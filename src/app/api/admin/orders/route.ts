import { NextRequest, NextResponse } from "next/server";
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { buildDateRangeFilter } from "@/lib/admin-api";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import { logger } from "@/lib/logger";

function buildOrderListWhere(
  searchParams: URLSearchParams
): Prisma.OrderWhereInput {
  const status = searchParams.get("status") || "";
  const paymentMethod = searchParams.get("paymentMethod") || "";
  const paymentStatus = searchParams.get("paymentStatus") || "";
  const refundStatus = searchParams.get("refundStatus") || "";
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const search = searchParams.get("search")?.trim();

  const where: Prisma.OrderWhereInput = { deleted: false };

  if (Object.values(OrderStatus).includes(status as OrderStatus)) {
    where.status = status as OrderStatus;
  }
  if (Object.values(PaymentMethod).includes(paymentMethod as PaymentMethod)) {
    where.paymentMethod = paymentMethod as PaymentMethod;
  }
  if (Object.values(PaymentStatus).includes(paymentStatus as PaymentStatus)) {
    where.paymentStatus = paymentStatus as PaymentStatus;
  }
  if (Object.values(RefundStatus).includes(refundStatus as RefundStatus)) {
    where.refundStatus = refundStatus as RefundStatus;
  }

  const createdAtFilter = buildDateRangeFilter(startDate, endDate);
  if (createdAtFilter) {
    where.createdAt = createdAtFilter;
  }

  if (search) {
    where.OR = [
      { code: { contains: search, mode: "insensitive" } },
      { fullName: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin("order_view");
    if (auth.error) return auth.error;

    await releaseExpiredOrderHolds();

    const { searchParams } = req.nextUrl;
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 10))
    );
    const where = buildOrderListWhere(searchParams);

    const [items, total, refundRequiredCount] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          items: true,
        },
      }),
      prisma.order.count({ where }),
      prisma.order.count({
        where: { deleted: false, refundStatus: RefundStatus.REFUND_REQUIRED },
      }),
    ]);

    return NextResponse.json({
      items,
      total,
      refundRequiredCount,
      page,
      limit,
    });
  } catch (error) {
    logger.error("GET /api/admin/orders error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách đơn hàng" },
      { status: 500 }
    );
  }
}
