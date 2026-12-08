import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, Prisma, RecordStatus } from "@prisma/client";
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

function resolveOptionalPatchString(
  raw: unknown,
  fallback: string | null
): string | null {
  if (raw === undefined) return fallback;
  return raw ? String(raw).trim() : null;
}

function parseDepartureUpdateDates(
  body: Record<string, unknown>,
  existing: { departureDate: Date; returnDate: Date | null }
):
  | { ok: true; departureDate: Date; returnDate: Date | null }
  | { ok: false; response: NextResponse } {
  const departureDateRaw = String(body.departureDate || "").trim();
  const departureDate = departureDateRaw
    ? new Date(departureDateRaw)
    : existing.departureDate;
  if (Number.isNaN(departureDate.getTime())) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Ngày khởi hành không hợp lệ" },
        { status: 400 }
      ),
    };
  }

  let returnDate: Date | null = existing.returnDate;
  if (body.returnDate !== undefined) {
    const returnRaw = body.returnDate ? String(body.returnDate).trim() : "";
    returnDate = returnRaw ? new Date(returnRaw) : null;
    if (returnDate && Number.isNaN(returnDate.getTime())) {
      return {
        ok: false,
        response: NextResponse.json(
          { message: "Ngày về không hợp lệ" },
          { status: 400 }
        ),
      };
    }
  }

  return { ok: true, departureDate, returnDate };
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; depId: string }> }
) {
  try {
    const auth = await requireAdmin("tour_edit");
    if (auth.error) return auth.error;

    const { id, depId } = await params;
    const existing = await prisma.tourDeparture.findFirst({
      where: { id: depId, tourId: id },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy lịch khởi hành" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const dates = parseDepartureUpdateDates(body, existing);
    if (!dates.ok) return dates.response;
    const { departureDate, returnDate } = dates;

    const rawPrices = {
      priceAdult: Number(body.priceAdult ?? existing.priceAdult),
      priceChild: Number(body.priceChild ?? existing.priceChild),
      priceBaby: Number(body.priceBaby ?? existing.priceBaby),
      priceNewAdult: Number(body.priceNewAdult ?? existing.priceNewAdult),
      priceNewChild: Number(body.priceNewChild ?? existing.priceNewChild),
      priceNewBaby: Number(body.priceNewBaby ?? existing.priceNewBaby),
    };
    const priceError = validateTourPrices(rawPrices);
    if (priceError) {
      return NextResponse.json({ message: priceError }, { status: 400 });
    }

    const nextCode = body.code
      ? String(body.code).trim().toUpperCase()
      : existing.code;

    if (nextCode !== existing.code) {
      const dup = await prisma.tourDeparture.findUnique({
        where: { code: nextCode },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { message: `Mã lịch khởi hành "${nextCode}" đã tồn tại` },
          { status: 409 }
        );
      }
    }

    const status: RecordStatus =
      body.status === RecordStatus.INACTIVE
        ? RecordStatus.INACTIVE
        : RecordStatus.ACTIVE;

    const hotelStarRaw = parseNonNegativeInt(
      body.hotelStar,
      existing.hotelStar
    );
    const hotelStar = Math.max(1, Math.min(5, hotelStarRaw));

    const updated = await prisma.$transaction(async (tx) => {
      const dep = await tx.tourDeparture.update({
        where: { id: depId },
        data: {
          code: nextCode,
          departureDate,
          returnDate,
          departureLocation:
            String(body.departureLocation || "").trim() ||
            existing.departureLocation,
          airline: resolveOptionalPatchString(body.airline, existing.airline),
          flightOut: resolveOptionalPatchString(
            body.flightOut,
            existing.flightOut
          ),
          flightBack: resolveOptionalPatchString(
            body.flightBack,
            existing.flightBack
          ),
          hotelStar,
          priceAdult: parseNonNegativeInt(body.priceAdult, existing.priceAdult),
          priceChild: parseNonNegativeInt(body.priceChild, existing.priceChild),
          priceBaby: parseNonNegativeInt(body.priceBaby, existing.priceBaby),
          priceNewAdult: parseNonNegativeInt(
            body.priceNewAdult,
            existing.priceNewAdult
          ),
          priceNewChild: parseNonNegativeInt(
            body.priceNewChild,
            existing.priceNewChild
          ),
          priceNewBaby: parseNonNegativeInt(
            body.priceNewBaby,
            existing.priceNewBaby
          ),
          singleRoomSurcharge: parseNonNegativeInt(
            body.singleRoomSurcharge,
            existing.singleRoomSurcharge
          ),
          stockAdult: parseNonNegativeInt(body.stockAdult, existing.stockAdult),
          stockChild: parseNonNegativeInt(body.stockChild, existing.stockChild),
          stockBaby: parseNonNegativeInt(body.stockBaby, existing.stockBaby),
          status,
        },
      });

      await syncTourSummaryFromDepartures(tx, id);
      return dep;
    });

    revalidateClientToursCache();

    return NextResponse.json({
      message: "Cập nhật lịch khởi hành thành công!",
      item: updated,
    });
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
    logger.error("PUT /api/admin/tours/[id]/departures/[depId] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật lịch khởi hành" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; depId: string }> }
) {
  try {
    const auth = await requireAdmin("tour_edit");
    if (auth.error) return auth.error;

    const { id, depId } = await params;
    const existing = await prisma.tourDeparture.findFirst({
      where: { id: depId, tourId: id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy lịch khởi hành" },
        { status: 404 }
      );
    }

    const deleteResult = await prisma.$transaction(async (tx) => {
      const activeBookings = await tx.orderItem.count({
        where: {
          departureId: depId,
          order: {
            deleted: false,
            status: { not: OrderStatus.CANCELLED },
          },
        },
      });

      if (activeBookings > 0) {
        return { conflictCount: activeBookings };
      }

      await tx.tourDeparture.delete({
        where: { id: depId },
      });
      await syncTourSummaryFromDepartures(tx, id);
      return { conflictCount: 0 };
    });

    if (deleteResult.conflictCount > 0) {
      return NextResponse.json(
        {
          message: `Lịch khởi hành đang có ${deleteResult.conflictCount} đơn đặt chỗ hoạt động. Vui lòng chuyển trạng thái Ngừng hoạt động (INACTIVE) thay vì xóa.`,
        },
        { status: 409 }
      );
    }

    revalidateClientToursCache();

    return NextResponse.json({
      message: "Đã xóa lịch khởi hành!",
    });
  } catch (error) {
    logger.error(
      "DELETE /api/admin/tours/[id]/departures/[depId] error:",
      error
    );
    return NextResponse.json(
      { message: "Lỗi xóa lịch khởi hành" },
      { status: 500 }
    );
  }
}
