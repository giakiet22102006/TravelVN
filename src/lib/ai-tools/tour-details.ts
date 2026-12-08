import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AssistantTourContext } from "@/lib/ai/types";
import type { TourDeparturePublic } from "@/types/ota";

const INCLUDED_STANDARD = [
  "Xe du lịch đời mới / vé máy bay theo chương trình",
  "Khách sạn tiêu chuẩn theo hạng tour",
  "Các bữa ăn chính và vé tham quan theo lịch trình",
  "Hướng dẫn viên suốt tuyến & bảo hiểm du lịch",
];

const EXCLUDED_STANDARD = [
  "Chi phí cá nhân (giặt ủi, đồ uống ngoài thực đơn, mua sắm)",
  "Phụ thu phòng đơn (nếu ở riêng 1 người)",
  "Vé cáp treo / trò chơi tự túc ngoài mục bao gồm",
  "Tiền tip cho tài xế & HDV (không bắt buộc)",
  "Thuế VAT 8–10% khi xuất hóa đơn GTGT doanh nghiệp",
];

function buildTourLookupOr(args: {
  slug?: string;
  code?: string;
  keyword?: string;
}): Array<Record<string, unknown>> {
  const slug = args.slug?.trim();
  const code = args.code?.trim().toUpperCase();
  const keyword = args.keyword?.trim();

  const whereOr: Array<Record<string, unknown>> = [];
  if (slug) whereOr.push({ slug });
  if (code) whereOr.push({ code });
  if (!slug && !code && keyword) {
    whereOr.push({ name: { contains: keyword, mode: "insensitive" } });
    whereOr.push({ code: { contains: keyword, mode: "insensitive" } });
  }
  return whereOr;
}

function normalizeTourSchedules(raw: unknown) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((item, idx) => {
    const obj = (item && typeof item === "object" ? item : {}) as Record<
      string,
      unknown
    >;
    return {
      day: idx + 1,
      title: String(obj.title || `Ngày ${idx + 1}`),
      description: String(obj.description || ""),
    };
  });
}

function effectivePrice(promo: number, base: number): number {
  return promo > 0 ? promo : base;
}

export async function executeGetTourDetails(args: {
  slug?: string;
  code?: string;
  keyword?: string;
}): Promise<{
  found: boolean;
  tour?: {
    id: string;
    code: string;
    slug: string;
    name: string;
    category: string;
    priceAdultVND: number;
    originalPriceAdultVND: number;
    priceChildVND: number;
    priceBabyVND: number;
    stockAdult: number;
    stockChild: number;
    stockBaby: number;
    duration: string;
    vehicle: string;
    departures: string[];
    departureDate: string | null;
    information: string | null;
    schedules: Array<{ day: number; title: string; description: string }>;
    includedStandard: string[];
    excludedStandard: string[];
    ratingAvg: number;
    reviewCount: number;
  };
  tourContext?: AssistantTourContext;
}> {
  const whereOr = buildTourLookupOr(args);
  if (whereOr.length === 0) {
    return { found: false };
  }

  const record = await prisma.tour.findFirst({
    where: {
      deleted: false,
      status: RecordStatus.ACTIVE,
      OR: whereOr,
    },
    select: {
      id: true,
      code: true,
      name: true,
      slug: true,
      avatar: true,
      priceAdult: true,
      priceNewAdult: true,
      priceChild: true,
      priceNewChild: true,
      priceBaby: true,
      priceNewBaby: true,
      stockAdult: true,
      stockChild: true,
      stockBaby: true,
      locations: true,
      time: true,
      vehicle: true,
      departureDate: true,
      information: true,
      schedules: true,
      durationDays: true,
      hotelStar: true,
      singleRoomSurcharge: true,
      tags: true,
      ratingAvg: true,
      reviewCount: true,
      departures: {
        where: { status: RecordStatus.ACTIVE },
        orderBy: [{ departureDate: "asc" }],
      },
      category: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  if (!record) return { found: false };

  const schedules = normalizeTourSchedules(record.schedules);
  const serializedDeps: TourDeparturePublic[] = record.departures.map((d) => ({
    ...d,
    departureDate: d.departureDate.toISOString(),
    returnDate: d.returnDate ? d.returnDate.toISOString() : null,
  }));
  const departureDateIso = record.departureDate
    ? record.departureDate.toISOString()
    : null;

  const tourContext: AssistantTourContext = {
    id: record.id,
    code: record.code,
    name: record.name,
    slug: record.slug,
    avatar: record.avatar,
    priceAdult: record.priceAdult,
    priceNewAdult: record.priceNewAdult,
    priceNewChild: record.priceNewChild,
    priceNewBaby: record.priceNewBaby,
    stockAdult: record.stockAdult,
    stockChild: record.stockChild,
    stockBaby: record.stockBaby,
    time: record.time,
    vehicle: record.vehicle,
    locations: record.locations,
    departureDate: departureDateIso,
    ratingAvg: record.ratingAvg,
    reviewCount: record.reviewCount,
    durationDays: record.durationDays,
    hotelStar: record.hotelStar,
    singleRoomSurcharge: record.singleRoomSurcharge,
    tags: record.tags,
    departures: serializedDeps,
    category: record.category,
  };

  return {
    found: true,
    tour: {
      id: record.id,
      code: record.code,
      slug: record.slug,
      name: record.name,
      category: record.category?.name || "",
      priceAdultVND: effectivePrice(record.priceNewAdult, record.priceAdult),
      originalPriceAdultVND: record.priceAdult,
      priceChildVND: effectivePrice(record.priceNewChild, record.priceChild),
      priceBabyVND: effectivePrice(record.priceNewBaby, record.priceBaby),
      stockAdult: record.stockAdult,
      stockChild: record.stockChild,
      stockBaby: record.stockBaby,
      duration: record.time,
      vehicle: record.vehicle,
      departures: Array.isArray(record.locations)
        ? record.locations.map((x) => String(x))
        : [],
      departureDate: departureDateIso,
      information: record.information,
      schedules,
      includedStandard: INCLUDED_STANDARD,
      excludedStandard: EXCLUDED_STANDARD,
      ratingAvg: record.ratingAvg,
      reviewCount: record.reviewCount,
    },
    tourContext,
  };
}
