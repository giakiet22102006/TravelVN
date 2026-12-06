import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import {
  listActivePublicCouponsInDb,
  validateAndCalculateDbCoupon,
} from "@/lib/coupons-service";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const coupons = await listActivePublicCouponsInDb();
    return NextResponse.json({ coupons });
  } catch (error) {
    logger.error("GET /api/client/coupons/validate error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách mã giảm giá" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const subTotal = Number(body.subTotal ?? 0);
    const tourIds = Array.isArray(body.tourIds)
      ? body.tourIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : undefined;
    const categoryIds = Array.isArray(body.categoryIds)
      ? body.categoryIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : undefined;

    if (!code) {
      return NextResponse.json(
        {
          valid: false,
          eligible: false,
          discount: 0,
          coupon: null,
          reason: "Vui lòng nhập mã giảm giá.",
        },
        { status: 400 }
      );
    }

    const currentUser = await getCurrentUser();
    let paidOrderCount = 0;
    if (currentUser) {
      paidOrderCount = await prisma.order.count({
        where: {
          userId: currentUser.id,
          deleted: false,
          status: { not: OrderStatus.CANCELLED },
          paymentStatus: PaymentStatus.PAID,
        },
      });
    }

    const result = await validateAndCalculateDbCoupon({
      rawCode: code,
      subTotal: Number.isFinite(subTotal) ? Math.max(0, subTotal) : 0,
      isAuthenticated: Boolean(currentUser),
      memberTier: currentUser?.memberTier ?? "BRONZE",
      paidOrderCount,
      tourIds,
      categoryIds,
    });

    return NextResponse.json({
      valid: result.valid,
      eligible: result.valid,
      discount: result.discount,
      coupon: result.coupon,
      reason: result.reason,
      requiresAuth: Boolean(result.requiresAuth),
    });
  } catch (error) {
    logger.error("POST /api/client/coupons/validate error:", error);
    return NextResponse.json(
      { message: "Lỗi kiểm tra mã giảm giá" },
      { status: 500 }
    );
  }
}
