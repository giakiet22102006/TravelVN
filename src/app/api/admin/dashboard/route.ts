import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus, RefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import { logger } from "@/lib/logger";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function getVietnamDateParts(date: Date = new Date()) {
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: vn.getUTCFullYear(),
    monthIndex: vn.getUTCMonth(),
    day: vn.getUTCDate(),
  };
}

function toMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function resolveTargetMonth(rawMonth: string | null): {
  monthKey: string;
  year: number;
  monthIndex: number;
} {
  const vnNow = getVietnamDateParts();

  if (rawMonth && /^\d{4}-\d{2}$/.test(rawMonth)) {
    const [yStr, mStr] = rawMonth.split("-");
    const year = Number(yStr);
    const monthNum = Number(mStr);
    if (year >= 2020 && year <= 2100 && monthNum >= 1 && monthNum <= 12) {
      return { monthKey: rawMonth, year, monthIndex: monthNum - 1 };
    }
  }

  return {
    monthKey: toMonthKey(vnNow.year, vnNow.monthIndex),
    year: vnNow.year,
    monthIndex: vnNow.monthIndex,
  };
}

function buildDailyRevenueSeries(
  monthOrders: Array<{ total: number; createdAt: Date }>,
  daysInMonth: number,
  monthIndex: number
) {
  const dailyTotals = new Map<number, { revenue: number; count: number }>();
  let monthRevenue = 0;

  for (const ord of monthOrders) {
    const { day } = getVietnamDateParts(ord.createdAt);
    const prev = dailyTotals.get(day) || { revenue: 0, count: 0 };
    prev.revenue += ord.total;
    prev.count += 1;
    dailyTotals.set(day, prev);
    monthRevenue += ord.total;
  }

  const chartData = Array.from({ length: daysInMonth }, (_, idx) => {
    const day = idx + 1;
    const actual = dailyTotals.get(day) || { revenue: 0, count: 0 };
    return {
      day,
      label: `${String(day).padStart(2, "0")}/${String(monthIndex + 1).padStart(2, "0")}`,
      revenue: actual.revenue,
      orderCount: actual.count,
    };
  });

  return { chartData, monthRevenue };
}

function buildMonthOptions(
  monthKey: string,
  distinctMonths: Array<{ monthKey: string }>
): string[] {
  const vnNow = getVietnamDateParts();
  const currentMonthKey = toMonthKey(vnNow.year, vnNow.monthIndex);
  const prevDate = new Date(Date.UTC(vnNow.year, vnNow.monthIndex - 1, 1));
  const prevMonthKey = toMonthKey(
    prevDate.getUTCFullYear(),
    prevDate.getUTCMonth()
  );

  const monthOptionsSet = new Set<string>([
    currentMonthKey,
    prevMonthKey,
    monthKey,
  ]);
  for (const row of distinctMonths) {
    if (row.monthKey && /^\d{4}-\d{2}$/.test(row.monthKey)) {
      monthOptionsSet.add(row.monthKey);
    }
  }

  return Array.from(monthOptionsSet).sort().reverse();
}

/**
 * Aggregates real Admin KPIs (paid non-refunded revenue, pending unpaid revenue,
 * refund queue count), Vietnam-timezone daily revenue series for the selected
 * month, and recent non-deleted orders from PostgreSQL.
 */
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin("dashboard_view");
    if (auth.error) return auth.error;

    await releaseExpiredOrderHolds();

    const { monthKey, year, monthIndex } = resolveTargetMonth(
      req.nextUrl.searchParams.get("month")
    );
    const startOfMonth = new Date(
      Date.UTC(year, monthIndex, 1, 0, 0, 0, 0) - VN_OFFSET_MS
    );
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const endOfMonth = new Date(
      Date.UTC(year, monthIndex, daysInMonth, 23, 59, 59, 999) - VN_OFFSET_MS
    );

    const paidRevenueWhere = {
      deleted: false,
      status: { not: OrderStatus.CANCELLED },
      paymentStatus: PaymentStatus.PAID,
      refundStatus: { not: RefundStatus.REFUNDED },
    };

    const [
      userCount,
      orderCount,
      revenueAgg,
      pendingRevenueAgg,
      refundRequiredCount,
      monthOrders,
      recentOrders,
      distinctMonths,
    ] = await Promise.all([
      prisma.user.count({ where: { deleted: false } }),
      prisma.order.count({ where: { deleted: false } }),
      prisma.order.aggregate({
        where: paidRevenueWhere,
        _sum: { total: true },
      }),
      prisma.order.aggregate({
        where: {
          deleted: false,
          status: { not: OrderStatus.CANCELLED },
          paymentStatus: PaymentStatus.UNPAID,
        },
        _sum: { total: true },
      }),
      prisma.order.count({
        where: {
          deleted: false,
          refundStatus: RefundStatus.REFUND_REQUIRED,
        },
      }),
      prisma.order.findMany({
        where: {
          ...paidRevenueWhere,
          createdAt: { gte: startOfMonth, lte: endOfMonth },
        },
        select: { total: true, createdAt: true },
      }),
      prisma.order.findMany({
        where: { deleted: false },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { items: true },
      }),
      prisma.$queryRaw<Array<{ monthKey: string }>>`
        SELECT DISTINCT to_char("createdAt" + interval '7 hours', 'YYYY-MM') AS "monthKey"
        FROM "Order"
        WHERE "deleted" = false
        ORDER BY "monthKey" DESC
      `,
    ]);

    const { chartData, monthRevenue } = buildDailyRevenueSeries(
      monthOrders,
      daysInMonth,
      monthIndex
    );

    return NextResponse.json({
      selectedMonth: monthKey,
      monthOptions: buildMonthOptions(monthKey, distinctMonths),
      kpis: {
        userCount,
        orderCount,
        totalRevenue: revenueAgg._sum.total ?? 0,
        monthRevenue,
        pendingRevenue: pendingRevenueAgg._sum.total ?? 0,
        refundRequiredCount,
      },
      chartData,
      recentOrders,
    });
  } catch (error) {
    logger.error("GET /api/admin/dashboard error:", error);
    return NextResponse.json(
      { message: "Lỗi tải dữ liệu tổng quan" },
      { status: 500 }
    );
  }
}
