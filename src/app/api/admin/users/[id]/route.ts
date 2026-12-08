import { NextRequest, NextResponse } from "next/server";
import {
  OrderStatus,
  PaymentStatus,
  RecordStatus,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { computeMemberTier } from "@/lib/loyalty";
import { USER_PUBLIC_SELECT } from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(["user_view", "user_edit"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const user = await prisma.user.findFirst({
      where: { id, deleted: false },
      select: {
        ...USER_PUBLIC_SELECT,
        provider: true,
        loyaltyPoints: true,
        lifetimePoints: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { message: "Không tìm thấy người dùng" },
        { status: 404 }
      );
    }

    const paidWhere = {
      userId: id,
      deleted: false,
      status: { not: OrderStatus.CANCELLED },
      paymentStatus: PaymentStatus.PAID,
      refundStatus: { not: RefundStatus.REFUNDED },
    };

    const [paidAgg, paidOrderCount, orders, loyaltyTransactions] =
      await Promise.all([
        prisma.order.aggregate({
          where: paidWhere,
          _sum: { total: true },
        }),
        prisma.order.count({ where: paidWhere }),
        prisma.order.findMany({
          where: { userId: id, deleted: false },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            code: true,
            total: true,
            status: true,
            paymentStatus: true,
            refundStatus: true,
            createdAt: true,
            items: {
              select: {
                id: true,
                name: true,
                departureDate: true,
              },
            },
          },
        }),
        prisma.loyaltyTransaction.findMany({
          where: { userId: id },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            type: true,
            points: true,
            description: true,
            orderId: true,
            createdAt: true,
          },
        }),
      ]);

    const memberTier = computeMemberTier(user.lifetimePoints);
    const totalSpent = paidAgg._sum.total ?? 0;

    return NextResponse.json({
      item: {
        ...user,
        memberTier,
        paidOrderCount,
        totalSpent,
        orders,
        loyaltyTransactions,
      },
    });
  } catch (error) {
    logger.error("GET /api/admin/users/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi tải thông tin người dùng" },
      { status: 500 }
    );
  }
}

function resolveRecordStatus(
  raw: unknown,
  fallback: RecordStatus
): RecordStatus {
  return Object.values(RecordStatus).includes(raw as RecordStatus)
    ? (raw as RecordStatus)
    : fallback;
}

function optionalTrimmed(raw: unknown): string | null {
  return raw ? String(raw).trim() : null;
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("user_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.user.findFirst({
      where: { id, deleted: false },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy người dùng" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();

    if (!fullName || !email) {
      return NextResponse.json(
        { message: "Họ tên và Email không được để trống" },
        { status: 400 }
      );
    }

    const emailTaken = await prisma.user.findFirst({
      where: { email, NOT: { id } },
      select: { id: true },
    });
    if (emailTaken) {
      return NextResponse.json(
        { message: "Email đã được sử dụng bởi người dùng khác" },
        { status: 409 }
      );
    }

    const status = resolveRecordStatus(body.status, existing.status);
    const isLockingUser =
      status === RecordStatus.INACTIVE &&
      existing.status !== RecordStatus.INACTIVE;

    const item = await prisma.user.update({
      where: { id },
      data: {
        fullName,
        email,
        phone: optionalTrimmed(body.phone),
        address: optionalTrimmed(body.address),
        avatar: optionalTrimmed(body.avatar),
        status,
        ...(isLockingUser ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        ...USER_PUBLIC_SELECT,
        loyaltyPoints: true,
        lifetimePoints: true,
      },
    });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: isLockingUser ? "USER_LOCKED" : "USER_UPDATED",
      targetType: "User",
      targetId: item.id,
      meta: {
        email: item.email,
        prevStatus: existing.status,
        nextStatus: status,
      },
      req,
    });

    return NextResponse.json({
      message: "Cập nhật người dùng thành công!",
      item,
    });
  } catch (error) {
    logger.error("PUT /api/admin/users/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật người dùng" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("user_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.user.findFirst({
      where: { id, deleted: false },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy người dùng" },
        { status: 404 }
      );
    }

    await prisma.user.update({
      where: { id },
      data: {
        deleted: true,
        tokenVersion: { increment: 1 },
      },
    });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "USER_DELETED",
      targetType: "User",
      targetId: id,
      req,
    });

    return NextResponse.json({ message: "Xóa người dùng thành công!" });
  } catch (error) {
    logger.error("DELETE /api/admin/users/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi xóa người dùng" },
      { status: 500 }
    );
  }
}
