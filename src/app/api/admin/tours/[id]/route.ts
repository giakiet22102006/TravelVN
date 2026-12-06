import { NextRequest, NextResponse } from "next/server";
import { Prisma, RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { generateUniqueTourSlug, validateTourPrices } from "@/lib/admin-api";
import { syncTourSummaryFromDepartures } from "@/lib/departure-sync";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { logger } from "@/lib/logger";

class TourUpdateError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function parseNonNegativeInt(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

function parseClampedInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function parseTourTags(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw.map((v) => String(v))
    : typeof raw === "string"
      ? raw.split(",")
      : [];
  const normalized = list.map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(normalized)).slice(0, 20);
}

function parsePolicyList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => String(v || "").trim())
    .filter(Boolean)
    .slice(0, 30);
}

function buildLegacyPricingUpdate(
  body: Record<string, unknown>
): Prisma.TourUncheckedUpdateInput {
  const rawPrices = {
    priceAdult: Number(body.priceAdult ?? 0),
    priceChild: Number(body.priceChild ?? 0),
    priceBaby: Number(body.priceBaby ?? 0),
    priceNewAdult: Number(body.priceNewAdult ?? 0),
    priceNewChild: Number(body.priceNewChild ?? 0),
    priceNewBaby: Number(body.priceNewBaby ?? 0),
  };
  const priceError = validateTourPrices(rawPrices);
  if (priceError) {
    throw new TourUpdateError(priceError, 400);
  }

  return {
    priceAdult: parseNonNegativeInt(body.priceAdult),
    priceChild: parseNonNegativeInt(body.priceChild),
    priceBaby: parseNonNegativeInt(body.priceBaby),
    priceNewAdult: parseNonNegativeInt(body.priceNewAdult),
    priceNewChild: parseNonNegativeInt(body.priceNewChild),
    priceNewBaby: parseNonNegativeInt(body.priceNewBaby),
    stockAdult: parseNonNegativeInt(body.stockAdult),
    stockChild: parseNonNegativeInt(body.stockChild),
    stockBaby: parseNonNegativeInt(body.stockBaby),
    departureDate: body.departureDate
      ? new Date(String(body.departureDate))
      : null,
  };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(["tour_view", "tour_edit"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const item = await prisma.tour.findFirst({
      where: { id, deleted: false },
      include: {
        _count: {
          select: { departures: true },
        },
      },
    });

    if (!item) {
      return NextResponse.json(
        { message: "Không tìm thấy tour" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item });
  } catch (error) {
    logger.error("GET /api/admin/tours/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi tải thông tin tour" },
      { status: 500 }
    );
  }
}

function buildCoreTourUpdateData(
  body: Record<string, unknown>,
  existing: {
    durationDays: number;
    hotelStar: number;
    singleRoomSurcharge: number;
  }
) {
  const status: RecordStatus =
    body.status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
  const locations = Array.isArray(body.locations)
    ? body.locations.map((v: unknown) => String(v))
    : [];
  const images = Array.isArray(body.images)
    ? body.images.map((v: unknown) => String(v)).filter(Boolean)
    : [];
  const schedules = Array.isArray(body.schedules)
    ? body.schedules.map((s: { title?: unknown; description?: unknown }) => ({
        title: String(s?.title || "").trim(),
        description: String(s?.description || "").trim(),
      }))
    : [];
  const durationDays =
    body.durationDays !== undefined
      ? parseClampedInt(body.durationDays, 1, 60, existing.durationDays)
      : existing.durationDays;
  const hotelStar =
    body.hotelStar !== undefined
      ? parseClampedInt(body.hotelStar, 1, 5, existing.hotelStar)
      : existing.hotelStar;
  const singleRoomSurcharge =
    body.singleRoomSurcharge !== undefined
      ? parseNonNegativeInt(
          body.singleRoomSurcharge,
          existing.singleRoomSurcharge
        )
      : existing.singleRoomSurcharge;
  const tags =
    body.tags !== undefined ? parseTourTags(body.tags) : undefined;
  const inclusions =
    body.inclusions !== undefined ? parsePolicyList(body.inclusions) : undefined;
  const exclusions =
    body.exclusions !== undefined ? parsePolicyList(body.exclusions) : undefined;
  const pickupPoints =
    body.pickupPoints !== undefined
      ? parsePolicyList(body.pickupPoints)
      : undefined;
  const visaNotes =
    body.visaNotes !== undefined
      ? body.visaNotes
        ? String(body.visaNotes).trim()
        : null
      : undefined;

  return {
    position: Math.max(1, parseNonNegativeInt(body.position, 1)),
    status,
    avatar: body.avatar ? String(body.avatar) : null,
    images,
    locations,
    time: String(body.time || "").trim(),
    vehicle: String(body.vehicle || "").trim(),
    information: body.information ? String(body.information) : null,
    schedules,
    durationDays,
    hotelStar,
    singleRoomSurcharge,
    ...(tags !== undefined ? { tags } : {}),
    ...(inclusions !== undefined ? { inclusions } : {}),
    ...(exclusions !== undefined ? { exclusions } : {}),
    ...(pickupPoints !== undefined ? { pickupPoints } : {}),
    ...(visaNotes !== undefined ? { visaNotes } : {}),
  };
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("tour_edit");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    const body = (await req.json()) as Record<string, unknown>;
    const name = String(body.name || "").trim();
    const categoryId = String(body.categoryId || "").trim();

    if (!name || !categoryId) {
      return NextResponse.json(
        { message: "Tên tour và danh mục là bắt buộc" },
        { status: 400 }
      );
    }

    const existing = await prisma.tour.findFirst({
      where: { id, deleted: false },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy tour" },
        { status: 404 }
      );
    }

    const slug =
      name !== existing.name
        ? await generateUniqueTourSlug(name, id)
        : existing.slug;
    const coreData = buildCoreTourUpdateData(body, existing);

    const updated = await prisma.$transaction(async (tx) => {
      const activeDepartureCount = await tx.tourDeparture.count({
        where: { tourId: id, status: RecordStatus.ACTIVE },
      });
      const legacyPricingData =
        activeDepartureCount > 0 ? {} : buildLegacyPricingUpdate(body);

      await tx.tour.update({
        where: { id },
        data: {
          name,
          slug,
          categoryId,
          ...coreData,
          ...legacyPricingData,
          updatedById: admin.id,
        },
      });

      await syncTourSummaryFromDepartures(tx, id);
      return tx.tour.findUniqueOrThrow({ where: { id } });
    });

    revalidateClientToursCache();
    return NextResponse.json({
      message: "Cập nhật tour thành công!",
      item: updated,
    });
  } catch (error) {
    if (error instanceof TourUpdateError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    logger.error("PUT /api/admin/tours/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật tour" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("tour_delete");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    await prisma.tour.update({
      where: { id },
      data: {
        deleted: true,
        deletedById: admin.id,
        deletedAt: new Date(),
      },
    });

    revalidateClientToursCache();

    return NextResponse.json({
      message: "Đã chuyển tour vào thùng rác!",
    });
  } catch (error) {
    logger.error("DELETE /api/admin/tours/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi khi xóa tour" },
      { status: 500 }
    );
  }
}
