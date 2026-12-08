import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { computeMemberTier } from "@/lib/loyalty";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

class PointsAdjustmentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("user_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const body = (await req.json()) as Record<string, unknown>;
    const rawDelta = Number(body.pointsDelta);
    const reason = String(body.reason || "").trim();

    if (
      !Number.isInteger(rawDelta) ||
      rawDelta === 0 ||
      Math.abs(rawDelta) > 1_000_000
    ) {
      return NextResponse.json(
        {
          message:
            "Số điểm điều chỉnh phải là số nguyên khác 0 (tối đa ±1.000.000 điểm)",
        },
        { status: 400 }
      );
    }

    if (reason.length < 5 || reason.length > 200) {
      return NextResponse.json(
        { message: "Lý do điều chỉnh điểm phải dài từ 5 đến 200 ký tự" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User" WHERE "id" = ${id} AND "deleted" = false FOR UPDATE
      `;

      const user = await tx.user.findFirst({
        where: { id, deleted: false },
        select: { id: true, loyaltyPoints: true, lifetimePoints: true },
      });

      if (!user) {
        throw new PointsAdjustmentError("Không tìm thấy người dùng", 404);
      }

      const nextBalance = user.loyaltyPoints + rawDelta;
      if (nextBalance < 0) {
        throw new PointsAdjustmentError(
          `Không thể trừ ${Math.abs(rawDelta).toLocaleString("vi-VN")} điểm vì khách hàng chỉ còn ${user.loyaltyPoints.toLocaleString("vi-VN")} điểm.`,
          400
        );
      }

      const updatedUser = await tx.user.update({
        where: { id },
        data: {
          loyaltyPoints: nextBalance,
          ...(rawDelta > 0
            ? { lifetimePoints: { increment: rawDelta } }
            : {}),
        },
        select: {
          id: true,
          loyaltyPoints: true,
          lifetimePoints: true,
        },
      });

      const txRecord = await tx.loyaltyTransaction.create({
        data: {
          userId: id,
          orderId: null,
          type: "ADMIN_ADJUSTMENT",
          points: rawDelta,
          description: `[Admin ${auth.admin.fullName}] ${reason}`,
        },
      });

      return { updatedUser, txRecord };
    });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "USER_POINTS_ADJUSTED",
      targetType: "User",
      targetId: id,
      meta: {
        pointsDelta: rawDelta,
        reason,
        loyaltyPoints: result.updatedUser.loyaltyPoints,
        lifetimePoints: result.updatedUser.lifetimePoints,
      },
      req,
    });

    return NextResponse.json({
      message:
        rawDelta > 0
          ? `Đã cộng +${rawDelta.toLocaleString("vi-VN")} điểm cho khách hàng!`
          : `Đã trừ ${Math.abs(rawDelta).toLocaleString("vi-VN")} điểm của khách hàng!`,
      loyaltyPoints: result.updatedUser.loyaltyPoints,
      lifetimePoints: result.updatedUser.lifetimePoints,
      memberTier: computeMemberTier(result.updatedUser.lifetimePoints),
      transaction: result.txRecord,
    });
  } catch (error) {
    if (error instanceof PointsAdjustmentError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    logger.error("POST /api/admin/users/[id]/points error:", error);
    return NextResponse.json(
      { message: "Lỗi điều chỉnh điểm thưởng" },
      { status: 500 }
    );
  }
}
