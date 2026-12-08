import { NextRequest, NextResponse } from "next/server";
import {
  CancelRequestStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { restoreOrderInventory } from "@/lib/admin-api";
import { reserveOrderItemStock } from "@/lib/order-holds";
import { releaseCouponUsageTx } from "@/lib/coupons-service";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import {
  awardOrderPointsIfEligibleTx,
  refundRedeemedPointsIfAnyTx,
  revokeEarnedPointsOnRefundTx,
} from "@/lib/loyalty";
import { reconcileRedeemedPointsOnReopenTx } from "@/lib/payment-webhook";
import {
  sendOrderStatusUpdateEmail,
  type OrderStatusEmailKind,
} from "@/lib/email";
import { buildVoucherVerificationUrl } from "@/lib/qr";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

function detectStatusEmailKind(
  prev: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
  },
  next: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
  }
): OrderStatusEmailKind | null {
  if (
    prev.refundStatus !== RefundStatus.REFUNDED &&
    next.refundStatus === RefundStatus.REFUNDED
  ) {
    return "REFUNDED";
  }
  if (
    prev.status !== OrderStatus.CANCELLED &&
    next.status === OrderStatus.CANCELLED
  ) {
    return "CANCELLED";
  }
  const wasApprovedPaid =
    prev.status === OrderStatus.APPROVED &&
    prev.paymentStatus === PaymentStatus.PAID;
  const isApprovedPaid =
    next.status === OrderStatus.APPROVED &&
    next.paymentStatus === PaymentStatus.PAID;
  if (!wasApprovedPaid && isApprovedPaid) {
    return "APPROVED_PAID";
  }
  return null;
}

class OrderUpdateError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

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

interface ParsedOrderUpdateInput {
  cancelRequestAction: "APPROVE" | "REJECT" | null;
  fullName: string;
  phone: string;
  email: string | null | undefined;
  note: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  nextStatus: OrderStatus;
  nextRefundStatus: RefundStatus | undefined;
}

function pickEnumValue<T extends string>(
  values: readonly T[],
  raw: unknown,
  fallback: T
): T {
  return values.includes(raw as T) ? (raw as T) : fallback;
}

async function parseOrderUpdateInput(
  req: NextRequest
): Promise<
  | { ok: true; data: ParsedOrderUpdateInput }
  | { ok: false; response: NextResponse }
> {
  let body: Record<string, unknown>;
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        ok: false,
        response: NextResponse.json(
          { message: "Dữ liệu cập nhật đơn hàng không hợp lệ" },
          { status: 400 }
        ),
      };
    }
    body = raw as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Payload JSON không hợp lệ" },
        { status: 400 }
      ),
    };
  }

  const cancelRequestAction =
    body.cancelRequestAction === "APPROVE" ||
    body.cancelRequestAction === "REJECT"
      ? body.cancelRequestAction
      : null;

  const fullName = String(body.fullName || "").trim();
  const phone = String(body.phone || "").trim();
  const email =
    body.email !== undefined
      ? body.email
        ? String(body.email).trim()
        : null
      : undefined;
  const note = body.note ? String(body.note).trim() : null;

  if (!cancelRequestAction && !fullName) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Tên khách hàng không được để trống" },
        { status: 400 }
      ),
    };
  }
  if (!cancelRequestAction && !phone) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Số điện thoại không được để trống" },
        { status: 400 }
      ),
    };
  }

  const nextRefundStatus = Object.values(RefundStatus).includes(
    body.refundStatus as RefundStatus
  )
    ? (body.refundStatus as RefundStatus)
    : undefined;

  return {
    ok: true,
    data: {
      cancelRequestAction,
      fullName,
      phone,
      email,
      note,
      paymentMethod: pickEnumValue(
        Object.values(PaymentMethod),
        body.paymentMethod,
        PaymentMethod.CASH
      ),
      paymentStatus: pickEnumValue(
        Object.values(PaymentStatus),
        body.paymentStatus,
        PaymentStatus.UNPAID
      ),
      nextStatus: pickEnumValue(
        Object.values(OrderStatus),
        body.status,
        OrderStatus.INITIAL
      ),
      nextRefundStatus,
    },
  };
}

type OrderWithItems = NonNullable<
  Awaited<
    ReturnType<
      typeof prisma.order.findFirst<{
        include: { items: true };
      }>
    >
  >
>;

async function approveCancelRequestTx(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  existing: OrderWithItems,
  adminId: string
) {
  if (existing.cancelRequestStatus !== CancelRequestStatus.REQUESTED) {
    throw new OrderUpdateError(
      "Đơn hàng không có yêu cầu hủy đang chờ duyệt.",
      409
    );
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const restorableItems = existing.items.filter(
    (it) => !it.departureDate || it.departureDate >= startOfToday
  );

  if (existing.status !== OrderStatus.CANCELLED && restorableItems.length > 0) {
    await restoreOrderInventory(tx, restorableItems);
  }
  await revokeEarnedPointsOnRefundTx(tx, existing.id);
  await refundRedeemedPointsIfAnyTx(
    tx,
    existing.id,
    "Hoàn điểm do duyệt yêu cầu hủy tour"
  );
  if (existing.paymentStatus === PaymentStatus.UNPAID) {
    await releaseCouponUsageTx(tx, existing.couponCode);
  }

  const isPaid = existing.paymentStatus === PaymentStatus.PAID;
  const savedOrder = await tx.order.update({
    where: { id: existing.id },
    data: {
      status: OrderStatus.CANCELLED,
      cancelReason: "CUSTOMER_CANCEL_APPROVED",
      cancelRequestStatus: CancelRequestStatus.APPROVED,
      refundStatus: isPaid ? RefundStatus.REFUNDED : existing.refundStatus,
      updatedById: adminId,
    },
    include: {
      items: true,
      updatedBy: { select: { id: true, fullName: true } },
    },
  });

  const emailKind: OrderStatusEmailKind = isPaid ? "REFUNDED" : "CANCELLED";
  return {
    item: savedOrder,
    emailKind,
    message: isPaid
      ? "Đã chấp nhận yêu cầu hủy và đánh dấu đã hoàn tiền!"
      : "Đã chấp nhận yêu cầu hủy đơn hàng!",
  };
}

async function rejectCancelRequestTx(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  existing: OrderWithItems,
  adminId: string
) {
  if (existing.cancelRequestStatus !== CancelRequestStatus.REQUESTED) {
    throw new OrderUpdateError(
      "Đơn hàng không có yêu cầu hủy đang chờ duyệt.",
      409
    );
  }

  const resetRefund =
    existing.refundStatus === RefundStatus.REFUND_REQUIRED &&
    existing.status !== OrderStatus.CANCELLED
      ? RefundStatus.NONE
      : existing.refundStatus;

  const savedOrder = await tx.order.update({
    where: { id: existing.id },
    data: {
      cancelRequestStatus: CancelRequestStatus.REJECTED,
      refundStatus: resetRefund,
      updatedById: adminId,
    },
    include: {
      items: true,
      updatedBy: { select: { id: true, fullName: true } },
    },
  });

  return {
    item: savedOrder,
    emailKind: null as OrderStatusEmailKind | null,
    message: "Đã từ chối yêu cầu hủy đơn hàng.",
  };
}

async function syncInventoryOnOrderTransitionTx(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  existing: OrderWithItems,
  nextStatus: OrderStatus
) {
  if (existing.status !== "CANCELLED" && nextStatus === "CANCELLED") {
    await restoreOrderInventory(tx, existing.items);
    await refundRedeemedPointsIfAnyTx(
      tx,
      existing.id,
      "Hoàn điểm do Admin hủy đơn"
    );
    if (existing.paymentStatus === PaymentStatus.UNPAID) {
      await releaseCouponUsageTx(tx, existing.couponCode);
    }
    return;
  }

  if (existing.status !== "CANCELLED" || nextStatus === "CANCELLED") {
    return;
  }

  for (const item of existing.items) {
    if (!item.tourId) continue;
    const ok = await reserveOrderItemStock(tx, {
      tourId: item.tourId,
      departureId: item.departureId,
      quantityAdult: item.quantityAdult,
      quantityChild: item.quantityChild,
      quantityBaby: item.quantityBaby,
    });
    if (!ok) {
      throw new OrderUpdateError(
        `Tour "${item.name}" không còn đủ chỗ trống để kích hoạt lại đơn hàng`,
        409
      );
    }
  }

  const reconcile = await reconcileRedeemedPointsOnReopenTx(tx, {
    id: existing.id,
    userId: existing.userId,
    pointsRedeemed: existing.pointsRedeemed,
  });
  if (reconcile.insufficient) {
    throw new OrderUpdateError(
      "Khách hàng không còn đủ điểm thưởng để kích hoạt lại đơn hàng đã hoàn điểm.",
      409
    );
  }
}

function buildOrderTransitionPatches(
  existing: OrderWithItems,
  nextStatus: OrderStatus,
  paymentStatus: PaymentStatus
) {
  const cancelReasonUpdate =
    existing.status !== "CANCELLED" && nextStatus === "CANCELLED"
      ? { cancelReason: "ADMIN_CANCELLED" }
      : existing.status === "CANCELLED" && nextStatus !== "CANCELLED"
        ? { cancelReason: null }
        : {};

  const paidAtUpdate =
    existing.paymentStatus !== PaymentStatus.PAID &&
    paymentStatus === PaymentStatus.PAID
      ? { paidAt: existing.paidAt ?? new Date() }
      : {};

  return { ...cancelReasonUpdate, ...paidAtUpdate };
}

async function applyStandardOrderUpdateTx(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  existing: OrderWithItems,
  input: ParsedOrderUpdateInput,
  adminId: string
) {
  const {
    fullName,
    phone,
    email,
    note,
    paymentMethod,
    paymentStatus,
    nextStatus,
    nextRefundStatus,
  } = input;

  if (
    existing.paymentStatus === PaymentStatus.PAID &&
    paymentStatus === PaymentStatus.UNPAID &&
    (nextStatus === OrderStatus.CANCELLED || Boolean(existing.paymentRef))
  ) {
    throw new OrderUpdateError(
      "Đơn hàng đã được thanh toán trước đó. Vui lòng tải lại trang trước khi cập nhật hoặc hoàn tiền.",
      409
    );
  }

  await syncInventoryOnOrderTransitionTx(tx, existing, nextStatus);

  const transitionPatches = buildOrderTransitionPatches(
    existing,
    nextStatus,
    paymentStatus
  );

  const savedOrder = await tx.order.update({
    where: { id: existing.id },
    data: {
      fullName,
      phone,
      ...(email !== undefined ? { email } : {}),
      note,
      paymentMethod,
      paymentStatus,
      ...(nextRefundStatus !== undefined
        ? { refundStatus: nextRefundStatus }
        : {}),
      status: nextStatus,
      ...transitionPatches,
      updatedById: adminId,
    },
    include: {
      items: true,
      updatedBy: { select: { id: true, fullName: true } },
    },
  });

  const effectiveRefundStatus = nextRefundStatus ?? existing.refundStatus;
  const emailKind = detectStatusEmailKind(
    {
      status: existing.status,
      paymentStatus: existing.paymentStatus,
      refundStatus: existing.refundStatus,
    },
    {
      status: nextStatus,
      paymentStatus,
      refundStatus: effectiveRefundStatus,
    }
  );

  if (
    effectiveRefundStatus === RefundStatus.REFUNDED ||
    nextStatus === OrderStatus.CANCELLED ||
    paymentStatus === PaymentStatus.UNPAID
  ) {
    await revokeEarnedPointsOnRefundTx(tx, existing.id);
    return { item: savedOrder, emailKind };
  }

  if (
    nextStatus === OrderStatus.APPROVED &&
    paymentStatus === PaymentStatus.PAID
  ) {
    const award = await awardOrderPointsIfEligibleTx(tx, existing.id);
    if (award.awarded) {
      return {
        item: { ...savedOrder, pointsEarned: award.points },
        emailKind,
      };
    }
  }

  return { item: savedOrder, emailKind };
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
