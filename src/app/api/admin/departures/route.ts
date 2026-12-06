import { NextRequest, NextResponse } from "next/server";
import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  RecordStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { buildDateRangeFilter } from "@/lib/admin-api";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import { logger } from "@/lib/logger";

interface DepartureOrderItemRow {
  orderId: string;
  quantityAdult: number;
  quantityChild: number;
  quantityBaby: number;
  singleRoomCount: number;
  order: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
  };
}

function summarizeDepartureBookings(
  items: DepartureOrderItemRow[],
  stockAdult: number,
  stockChild: number,
  stockBaby: number
) {
  let soldSeats = 0;
  let heldSeats = 0;
  let totalSingleRooms = 0;
  const orderIds = new Set<string>();

  for (const item of items) {
    const seats = item.quantityAdult + item.quantityChild + item.quantityBaby;
    totalSingleRooms += item.singleRoomCount;
    orderIds.add(item.orderId);

    const isConfirmed =
      item.order.paymentStatus === PaymentStatus.PAID ||
      item.order.status === OrderStatus.APPROVED;
    if (isConfirmed) {
      soldSeats += seats;
    } else if (item.order.status === OrderStatus.INITIAL) {
      heldSeats += seats;
    }
  }

  const remainingSeats =
    Math.max(0, stockAdult) + Math.max(0, stockChild) + Math.max(0, stockBaby);
  const totalCapacity = soldSeats + heldSeats + remainingSeats;
  const fillRate =
    totalCapacity > 0
      ? Math.round(((soldSeats + heldSeats) / totalCapacity) * 100)
      : 0;

  return {
    soldSeats,
    heldSeats,
    remainingSeats,
    totalCapacity,
    fillRate,
    totalSingleRooms,
    orderCount: orderIds.size,
  };
}

function buildDepartureWhere(
  searchParams: URLSearchParams
): Prisma.TourDepartureWhereInput {
  const fromDate = searchParams.get("fromDate");
  const toDate = searchParams.get("toDate");
  const departureLocation = searchParams.get("departureLocation")?.trim();
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status");

  const where: Prisma.TourDepartureWhereInput = {
    tour: { deleted: false },
  };

  if (status === RecordStatus.ACTIVE || status === RecordStatus.INACTIVE) {
    where.status = status;
  }

  const dateFilter = buildDateRangeFilter(fromDate, toDate);
  if (dateFilter) {
    where.departureDate = dateFilter;
  }

  if (departureLocation) {
    where.departureLocation = departureLocation;
  }

  if (search) {
    where.OR = [
      { code: { contains: search, mode: "insensitive" } },
      { airline: { contains: search, mode: "insensitive" } },
      { tour: { name: { contains: search, mode: "insensitive" } } },
      { tour: { code: { contains: search, mode: "insensitive" } } },
    ];
  }

  return where;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(["tour_view", "order_view"]);
    if (auth.error) return auth.error;

    await releaseExpiredOrderHolds();

    const { searchParams } = req.nextUrl;
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 20))
    );
    const where = buildDepartureWhere(searchParams);

    const [departures, total, locationRows] = await Promise.all([
      prisma.tourDeparture.findMany({
        where,
        orderBy: [{ departureDate: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          tour: {
            select: {
              id: true,
              code: true,
              name: true,
              slug: true,
              durationDays: true,
            },
          },
          orderItems: {
            where: {
              order: {
                deleted: false,
                status: { not: OrderStatus.CANCELLED },
              },
            },
            select: {
              orderId: true,
              quantityAdult: true,
              quantityChild: true,
              quantityBaby: true,
              singleRoomCount: true,
              order: {
                select: { status: true, paymentStatus: true },
              },
            },
          },
        },
      }),
      prisma.tourDeparture.count({ where }),
      prisma.tourDeparture.findMany({
        where: { tour: { deleted: false } },
        distinct: ["departureLocation"],
        select: { departureLocation: true },
        orderBy: { departureLocation: "asc" },
      }),
    ]);

    const items = departures.map((dep) => {
      const stats = summarizeDepartureBookings(
        dep.orderItems,
        dep.stockAdult,
        dep.stockChild,
        dep.stockBaby
      );
      return {
        id: dep.id,
        tourId: dep.tourId,
        code: dep.code,
        departureDate: dep.departureDate,
        returnDate: dep.returnDate,
        departureLocation: dep.departureLocation,
        airline: dep.airline,
        flightOut: dep.flightOut,
        flightBack: dep.flightBack,
        hotelStar: dep.hotelStar,
        priceNewAdult: dep.priceNewAdult,
        priceAdult: dep.priceAdult,
        stockAdult: dep.stockAdult,
        stockChild: dep.stockChild,
        stockBaby: dep.stockBaby,
        status: dep.status,
        tour: dep.tour,
        ...stats,
      };
    });

    const locations = locationRows
      .map((r) => r.departureLocation.trim())
      .filter(Boolean);

    return NextResponse.json({ items, total, page, limit, locations });
  } catch (error) {
    logger.error("GET /api/admin/departures error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách điều hành khởi hành" },
      { status: 500 }
    );
  }
}
