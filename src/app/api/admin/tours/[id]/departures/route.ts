import { NextRequest, NextResponse } from "next/server";
import { Prisma, RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { validateTourPrices } from "@/lib/admin-api";
import { syncTourSummaryFromDepartures } from "@/lib/departure-sync";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { logger } from "@/lib/logger";

function parseNonNegativeInt(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(["tour_view", "tour_edit"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const tour = await prisma.tour.findFirst({
      where: { id, deleted: false },
      select: { id: true, code: true, name: true },
    });

    if (!tour) {
      return NextResponse.json(
        { message: "Không tìm thấy tour" },
        { status: 404 }
      );
    }

    const items = await prisma.tourDeparture.findMany({
      where: { tourId: id },
      orderBy: [{ departureDate: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ items });
  } catch (error) {
    logger.error("GET /api/admin/tours/[id]/departures error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách lịch khởi hành" },
      { status: 500 }
    );
  }
}

async function resolveUniqueDepartureCode(
  tourCode: string,
  departureDate: Date,
  rawCustomCode: unknown
): Promise<{ code?: string; error?: NextResponse }> {
  const customCode = String(rawCustomCode || "")
    .trim()
    .toUpperCase();
  const dateStamp = departureDate.toISOString().slice(2, 10).replace(/-/g, "");
  let finalCode = customCode || `${tourCode}-${dateStamp}`;

  if (customCode) {
    const exists = await prisma.tourDeparture.findUnique({
      where: { code: finalCode },
      select: { id: true },
    });
    if (exists) {
      return {
        error: NextResponse.json(
          { message: `Mã lịch khởi hành "${finalCode}" đã tồn tại` },
          { status: 409 }
        ),
      };
    }
    return { code: finalCode };
  }

  let seq = 1;
  while (true) {
    const exists = await prisma.tourDeparture.findUnique({
      where: { code: finalCode },
      select: { id: true },
    });
    if (!exists) return { code: finalCode };
    finalCode = `${tourCode}-${dateStamp}-${seq++}`;
  }
}

function parseDepartureDates(body: Record<string, unknown>):
  | { ok: true; departureDate: Date; returnDate: Date | null }
  | { ok: false; response: NextResponse } {
  const departureDateRaw = String(body.departureDate || "").trim();
  const departureDate = departureDateRaw ? new Date(departureDateRaw) : null;
  if (!departureDate || Number.isNaN(departureDate.getTime())) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Ngày khởi hành không hợp lệ" },
        { status: 400 }
      ),
    };
  }

  const returnDateRaw = body.returnDate ? String(body.returnDate).trim() : "";
  const returnDate = returnDateRaw ? new Date(returnDateRaw) : null;
  if (returnDate && Number.isNaN(returnDate.getTime())) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Ngày về không hợp lệ" },
        { status: 400 }
      ),
    };
  }

  return { ok: true, departureDate, returnDate };
}

function optionalTrimmedString(val: unknown): string | null {
  return val ? String(val).trim() : null;
}

function validateDepartureBodyPrices(body: Record<string, unknown>): string | null {
  return validateTourPrices({
    priceAdult: Number(body.priceAdult ?? 0),
    priceChild: Number(body.priceChild ?? 0),
    priceBaby: Number(body.priceBaby ?? 0),
    priceNewAdult: Number(body.priceNewAdult ?? 0),
    priceNewChild: Number(body.priceNewChild ?? 0),
    priceNewBaby: Number(body.priceNewBaby ?? 0),
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("tour_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const tour = await prisma.tour.findFirst({
      where: { id, deleted: false },
      select: { id: true, code: true, hotelStar: true },
    });

    if (!tour) {
      return NextResponse.json(
        { message: "Không tìm thấy tour" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const dates = parseDepartureDates(body);
    if (!dates.ok) return dates.response;
    const { departureDate, returnDate } = dates;

    const departureLocation =
      String(body.departureLocation || "").trim() || "Hà Nội";

    const priceError = validateDepartureBodyPrices(body);
    if (priceError) {
      return NextResponse.json({ message: priceError }, { status: 400 });
    }

    const resolvedCode = await resolveUniqueDepartureCode(
      tour.code,
      departureDate,
      body.code
    );
    if (resolvedCode.error || !resolvedCode.code) return resolvedCode.error!;

    const status: RecordStatus =
      body.status === RecordStatus.INACTIVE
        ? RecordStatus.INACTIVE
        : RecordStatus.ACTIVE;

    const hotelStarRaw = parseNonNegativeInt(body.hotelStar, tour.hotelStar);
    const hotelStar = Math.max(1, Math.min(5, hotelStarRaw));

    const created = await prisma.$transaction(async (tx) => {
      const dep = await tx.tourDeparture.create({
        data: {
          tourId: id,
          code: resolvedCode.code!,
          departureDate,
          returnDate,
          departureLocation,
          airline: optionalTrimmedString(body.airline),
          flightOut: optionalTrimmedString(body.flightOut),
          flightBack: optionalTrimmedString(body.flightBack),
          hotelStar,
          priceAdult: parseNonNegativeInt(body.priceAdult),
          priceChild: parseNonNegativeInt(body.priceChild),
          priceBaby: parseNonNegativeInt(body.priceBaby),
          priceNewAdult: parseNonNegativeInt(body.priceNewAdult),
          priceNewChild: parseNonNegativeInt(body.priceNewChild),
          priceNewBaby: parseNonNegativeInt(body.priceNewBaby),
          singleRoomSurcharge: parseNonNegativeInt(
            body.singleRoomSurcharge,
            500000
          ),
          stockAdult: parseNonNegativeInt(body.stockAdult, 20),
          stockChild: parseNonNegativeInt(body.stockChild, 10),
          stockBaby: parseNonNegativeInt(body.stockBaby, 5),
          status,
        },
      });

      await syncTourSummaryFromDepartures(tx, id);
      return dep;
    });

    revalidateClientToursCache();

    return NextResponse.json(
      {
        message: "Tạo lịch khởi hành thành công!",
        item: created,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "Mã lịch khởi hành đã tồn tại" },
        { status: 409 }
      );
    }
    logger.error("POST /api/admin/tours/[id]/departures error:", error);
    return NextResponse.json(
      { message: "Lỗi tạo lịch khởi hành" },
      { status: 500 }
    );
  }
}
