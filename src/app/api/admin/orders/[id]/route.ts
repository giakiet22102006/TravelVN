import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { restoreOrderInventory } from "@/lib/admin-api";
import { releaseCouponUsageTx } from "@/lib/coupons-service";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import {
  refundRedeemedPointsIfAnyTx,
  revokeEarnedPointsOnRefundTx,
} from "@/lib/loyalty";
import { sendOrderStatusUpdateEmail } from "@/lib/email";
import { buildVoucherVerificationUrl } from "@/lib/qr";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";
import {
  applyStandardOrderUpdateTx,
  approveCancelRequestTx,
  OrderUpdateError,
  parseOrderUpdateInput,
  rejectCancelRequestTx,
} from "@/lib/orders/admin-order-update";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("order_view");
    if (auth.error) return auth.error;

    const { id } = await params;
    const item = await prisma.order.findFirst({
      where: { id, deleted: false },
      include: {
        items: true,
        updatedBy: { select: { id: true, fullName: true } },
      },
    });

    if (!item) {
      return NextResponse.json(
        { message: "Không tìm thấy đơn hàng" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item });
  } catch (error) {
    logger.error("GET /api/admin/orders/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi tải thông tin đơn hàng" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("order_edit");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    const parsedInput = await parseOrderUpdateInput(req);
    if (!parsedInput.ok) return parsedInput.response;
    const { cancelRequestAction } = parsedInput.data;

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;

      const existing = await tx.order.findFirst({
        where: { id, deleted: false },
        include: { items: true },
      });

      if (!existing) {
        throw new OrderUpdateError("Không tìm thấy đơn hàng", 404);
      }

      if (cancelRequestAction === "APPROVE") {
        return approveCancelRequestTx(tx, existing, admin.id);
      }

      if (cancelRequestAction === "REJECT") {
        return rejectCancelRequestTx(tx, existing, admin.id);
      }

      return applyStandardOrderUpdateTx(tx, existing, parsedInput.data, admin.id);
    });

    const updated = txResult.item;
    revalidateClientToursCache();

    const auditAction =
      cancelRequestAction === "APPROVE"
        ? "ORDER_CANCEL_REQUEST_APPROVED"
        : cancelRequestAction === "REJECT"
          ? "ORDER_CANCEL_REQUEST_REJECTED"
          : "ORDER_UPDATED";
    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: auditAction,
      targetType: "Order",
      targetId: updated.id,
      meta: {
        orderCode: updated.code,
        status: updated.status,
        paymentStatus: updated.paymentStatus,
        refundStatus: updated.refundStatus,
        cancelRequestStatus: updated.cancelRequestStatus,
      },
      req,
    });

    if (txResult.emailKind && updated.email?.trim()) {
      await sendOrderStatusUpdateEmail({
        to: updated.email,
        orderCode: updated.code,
        fullName: updated.fullName,
        statusKind: txResult.emailKind,
        total: updated.total,
        voucherUrl:
          txResult.emailKind === "APPROVED_PAID"
            ? buildVoucherVerificationUrl(updated.code)
            : undefined,
        cancelReason: updated.cancelReason,
        refundAmount:
          txResult.emailKind === "REFUNDED"
            ? updated.estimatedRefundAmount ?? updated.total
            : undefined,
      });
    }

    return NextResponse.json({
      message:
        ("message" in txResult && txResult.message) ||
        "Cập nhật đơn hàng thành công!",
      item: updated,
    });
  } catch (error) {
    if (error instanceof OrderUpdateError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    logger.error("PUT /api/admin/orders/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật đơn hàng" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("order_delete");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} FOR UPDATE`;

      const existing = await tx.order.findFirst({
        where: { id, deleted: false },
        include: { items: true },
      });

      if (!existing) {
        throw new OrderUpdateError("Không tìm thấy đơn hàng", 404);
      }

      if (existing.status !== "CANCELLED") {
        await restoreOrderInventory(tx, existing.items);
        await refundRedeemedPointsIfAnyTx(
          tx,
          existing.id,
          "Hoàn điểm do xóa đơn"
        );
        if (existing.paymentStatus === PaymentStatus.UNPAID) {
          await releaseCouponUsageTx(tx, existing.couponCode);
        }
      }

      if (existing.pointsEarned > 0) {
        await revokeEarnedPointsOnRefundTx(tx, existing.id);
      }

      await tx.order.update({
        where: { id },
        data: {
          deleted: true,
          updatedById: admin.id,
        },
      });
    });

    revalidateClientToursCache();

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "ORDER_DELETED",
      targetType: "Order",
      targetId: id,
      req,
    });

    return NextResponse.json({ message: "Xóa đơn hàng thành công!" });
  } catch (error) {
    if (error instanceof OrderUpdateError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    logger.error("DELETE /api/admin/orders/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi xóa đơn hàng" },
      { status: 500 }
    );
  }
}
