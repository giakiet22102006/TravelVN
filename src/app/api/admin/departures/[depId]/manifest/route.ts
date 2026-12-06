import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { buildCsvWithBom } from "@/lib/csv-export";
import { formatDateVN } from "@/lib/format";
import { logger } from "@/lib/logger";
import type { OrderPassengerInput } from "@/types/ota";

interface ManifestRow {
  stt: number;
  orderCode: string;
  paymentStatusLabel: string;
  passengerName: string;
  tierLabel: string;
  genderLabel: string;
  birthDate: string;
  documentNumber: string;
  singleRoomCount: number;
  contactName: string;
  contactPhone: string;
  note: string;
}

const TIER_LABELS: Record<string, string> = {
  ADULT: "Người lớn",
  CHILD: "Trẻ em",
  BABY: "Em bé",
};

const GENDER_LABELS: Record<string, string> = {
  MALE: "Nam",
  FEMALE: "Nữ",
  OTHER: "Khác",
};

const CSV_HEADERS = [
  "STT",
  "Mã đơn",
  "Trạng thái TT",
  "Họ tên hành khách",
  "Hạng vé",
  "Giới tính",
  "Ngày sinh",
  "CCCD/Hộ chiếu",
  "Phòng đơn",
  "Người liên hệ",
  "SĐT liên hệ",
  "Ghi chú",
];

function parsePassengers(raw: unknown): OrderPassengerInput[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (p): p is OrderPassengerInput =>
      Boolean(p) && typeof p === "object" && "fullName" in p
  );
}

function buildManifestRows(
  orderItems: Array<{
    quantityAdult: number;
    quantityChild: number;
    quantityBaby: number;
    singleRoomCount: number;
    passengers: unknown;
    order: {
      code: string;
      fullName: string;
      phone: string;
      note: string | null;
      paymentStatus: PaymentStatus;
    };
  }>
): ManifestRow[] {
  const rows: ManifestRow[] = [];

  for (const item of orderItems) {
    const paymentStatusLabel =
      item.order.paymentStatus === PaymentStatus.PAID
        ? "Đã thanh toán"
        : "Chưa thanh toán";
    const passengers = parsePassengers(item.passengers);

    if (passengers.length > 0) {
      passengers.forEach((p, idx) => {
        rows.push({
          stt: rows.length + 1,
          orderCode: item.order.code,
          paymentStatusLabel,
          passengerName: String(p.fullName || "").trim() || item.order.fullName,
          tierLabel: TIER_LABELS[p.tier] || String(p.tier || ""),
          genderLabel: GENDER_LABELS[p.gender] || String(p.gender || ""),
          birthDate: p.birthDate ? formatDateVN(p.birthDate) : "",
          documentNumber: String(p.documentNumber || "").trim(),
          singleRoomCount: idx === 0 ? item.singleRoomCount : 0,
          contactName: item.order.fullName,
          contactPhone: item.order.phone,
          note: item.order.note || "",
        });
      });
      continue;
    }

    const summaryTier = `${item.quantityAdult} NL / ${item.quantityChild} TE / ${item.quantityBaby} EB`;
    rows.push({
      stt: rows.length + 1,
      orderCode: item.order.code,
      paymentStatusLabel,
      passengerName: `${item.order.fullName} (Chưa khai báo danh sách khách)`,
      tierLabel: summaryTier,
      genderLabel: "",
      birthDate: "",
      documentNumber: "",
      singleRoomCount: item.singleRoomCount,
      contactName: item.order.fullName,
      contactPhone: item.order.phone,
      note: item.order.note || "",
    });
  }

  return rows;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ depId: string }> }
) {
  try {
    const auth = await requireAdmin("order_view");
    if (auth.error) return auth.error;

    const { depId } = await params;
    const departure = await prisma.tourDeparture.findUnique({
      where: { id: depId },
      include: {
        tour: { select: { id: true, code: true, name: true } },
      },
    });

    if (!departure) {
      return NextResponse.json(
        { message: "Không tìm thấy lịch khởi hành" },
        { status: 404 }
      );
    }

    const orderItems = await prisma.orderItem.findMany({
      where: {
        departureId: depId,
        order: {
          deleted: false,
          status: { not: OrderStatus.CANCELLED },
        },
      },
      orderBy: { order: { createdAt: "asc" } },
      include: {
        order: {
          select: {
            code: true,
            fullName: true,
            phone: true,
            note: true,
            paymentStatus: true,
          },
        },
      },
    });

    const rows = buildManifestRows(orderItems);
    const format = req.nextUrl.searchParams.get("format") || "json";

    if (format === "csv") {
      const csvRows = rows.map((r) => [
        r.stt,
        r.orderCode,
        r.paymentStatusLabel,
        r.passengerName,
        r.tierLabel,
        r.genderLabel,
        r.birthDate,
        r.documentNumber,
        r.singleRoomCount > 0 ? r.singleRoomCount : "",
        r.contactName,
        r.contactPhone,
        r.note,
      ]);
      const csv = buildCsvWithBom(CSV_HEADERS, csvRows);
      const safeCode = departure.code.replace(/[^a-zA-Z0-9_-]/g, "_");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="manifest-${safeCode}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({
      departure: {
        id: departure.id,
        code: departure.code,
        departureDate: departure.departureDate,
        returnDate: departure.returnDate,
        departureLocation: departure.departureLocation,
        airline: departure.airline,
        flightOut: departure.flightOut,
        flightBack: departure.flightBack,
        tourName: departure.tour.name,
        tourCode: departure.tour.code,
      },
      totalPassengers: rows.length,
      rows,
    });
  } catch (error) {
    logger.error("GET /api/admin/departures/[depId]/manifest error:", error);
    return NextResponse.json(
      { message: "Lỗi xuất danh sách hành khách" },
      { status: 500 }
    );
  }
}
