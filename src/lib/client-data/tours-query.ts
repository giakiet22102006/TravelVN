import { cache } from "react";
import { unstable_cache } from "next/cache";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { resolveCategoryTreeBySlug } from "@/lib/client-data/shell";
import {
  ORDER_BY_MAP,
  type QueryableTourRow,
  applyPostFilters,
  buildToursWhere,
} from "@/lib/client-data/tours-filter";
import {
  CLIENT_TOUR_SELECT,
  type CategoryFlatItem,
  type ClientToursQueryInput,
  type NormalizedToursQuery,
  matchesSearchTerm,
  normalizeVietnameseText,
  serializeTourDates,
} from "@/lib/client-data/types";

const POST_FILTER_SORT_MODES = new Set([
  "deal",
  "price-asc",
  "price-desc",
  "rating-desc",
  "departure-asc",
]);

function needsPostFiltering(q: NormalizedToursQuery): boolean {
  const hasScheduleOrPax =
    Boolean(q.departureLocation) ||
    Boolean(q.departureDateRaw) ||
    Boolean(q.departureMonth) ||
    q.adult > 0 ||
    q.child > 0 ||
    q.baby > 0;
  return (
    q.dealOnly ||
    POST_FILTER_SORT_MODES.has(q.sort) ||
    Boolean(q.keyword || q.destination || q.vehicle) ||
    q.tags.length > 0 ||
    hasScheduleOrPax
  );
}

function toPositiveInt(value: number | undefined, fallback = 0): number {
  return value && value > 0 ? Math.floor(value) : fallback;
}

function trimOrEmpty(value: string | undefined): string {
  return value?.trim() || "";
}

function normalizeToursQueryInput(
  input: ClientToursQueryInput,
  categoryIds: string[] | null,
  page: number,
  limit: number
): NormalizedToursQuery {
  return {
    categoryIds,
    keyword: trimOrEmpty(input.keyword),
    destination: trimOrEmpty(input.destination),
    departureLocation: trimOrEmpty(input.departureLocation),
    departureDateRaw: trimOrEmpty(input.departureDate),
    departureMonth: trimOrEmpty(input.departureMonth),
    adult: toPositiveInt(input.adult),
    child: toPositiveInt(input.child),
    baby: toPositiveInt(input.baby),
    priceRange: trimOrEmpty(input.priceRange),
    minPrice: toPositiveInt(input.minPrice),
    maxPrice: toPositiveInt(input.maxPrice),
    durationBucket: trimOrEmpty(input.durationBucket),
    vehicle: trimOrEmpty(input.vehicle),
    hotelStar: toPositiveInt(input.hotelStar),
    tags: Array.isArray(input.tags)
      ? input.tags.map((t) => t.trim().toUpperCase()).filter(Boolean)
      : [],
    dealOnly: Boolean(input.dealOnly),
    sort: trimOrEmpty(input.sort),
    page,
    limit,
  };
}

const executeToursQueryCached = unstable_cache(
  async (serializedParams: string) => {
    const q = JSON.parse(serializedParams) as NormalizedToursQuery;
    const where = buildToursWhere(q);
    const hasTextFilter = Boolean(q.keyword || q.destination);

    if (needsPostFiltering(q)) {
      const allMatching = await prisma.tour.findMany({
        where,
        select: { ...CLIENT_TOUR_SELECT, information: hasTextFilter },
        orderBy:
          ORDER_BY_MAP[q.sort] ?? [{ position: "asc" }, { createdAt: "desc" }],
      });

      const filtered = applyPostFilters(allMatching as QueryableTourRow[], q);
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / q.limit));
      const effectivePage = Math.min(q.page, totalPages);
      const paged = filtered
        .slice((effectivePage - 1) * q.limit, effectivePage * q.limit)
        .map(serializeTourDates);

      return { tours: paged, total, page: effectivePage, totalPages };
    }

    const total = await prisma.tour.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / q.limit));
    const effectivePage = Math.min(q.page, totalPages);

    const tours = await prisma.tour.findMany({
      where,
      select: CLIENT_TOUR_SELECT,
      orderBy:
        ORDER_BY_MAP[q.sort] ?? [{ position: "asc" }, { createdAt: "desc" }],
      skip: (effectivePage - 1) * q.limit,
      take: q.limit,
    });

    return {
      tours: tours.map(serializeTourDates),
      total,
      page: effectivePage,
      totalPages,
    };
  },
  ["client-tours-query-v4"],
  {
    revalidate: 120,
    tags: [CACHE_TAGS.clientTours],
  }
);

export const queryClientTours = cache(async (input: ClientToursQueryInput) => {
  const categorySlug = trimOrEmpty(input.categorySlug);
  const page = Math.max(1, toPositiveInt(input.page, 1));
  const limit = Math.min(50, Math.max(1, toPositiveInt(input.limit, 9)));

  let categoryInfo: CategoryFlatItem | null = null;
  let categoryIds: string[] | null = null;

  if (categorySlug) {
    const resolved = await resolveCategoryTreeBySlug(categorySlug);
    categoryInfo = resolved.categoryInfo;
    categoryIds = resolved.categoryIds;
    if (!categoryIds) {
      return {
        tours: [],
        total: 0,
        page,
        totalPages: 1,
        categoryInfo: null,
      };
    }
  }

  const normalized = normalizeToursQueryInput(input, categoryIds, page, limit);
  const result = await executeToursQueryCached(JSON.stringify(normalized));
  return { ...result, categoryInfo };
});

export async function suggestToursAndDestinations(query: string, limit = 6) {
  const allTours = await prisma.tour.findMany({
    where: {
      deleted: false,
      status: RecordStatus.ACTIVE,
      category: { deleted: false, status: RecordStatus.ACTIVE },
    },
    select: CLIENT_TOUR_SELECT,
    orderBy: [{ position: "asc" }, { reviewCount: "desc" }],
  });

  const popularDestinations = [
    "Hà Nội",
    "Sapa",
    "Hạ Long",
    "Đà Nẵng",
    "Hội An",
    "Phú Quốc",
    "Đà Lạt",
    "Nhật Bản",
    "Singapore",
    "Châu Âu",
  ];

  const q = query.trim();
  const normQ = normalizeVietnameseText(q);

  const matchedDestinations = normQ
    ? popularDestinations.filter((d) =>
        normalizeVietnameseText(d).includes(normQ)
      )
    : popularDestinations.slice(0, 5);

  const matchedTours = normQ
    ? allTours.filter((t) => matchesSearchTerm(t, q))
    : allTours;

  return {
    destinations: matchedDestinations.slice(0, 5),
    tours: matchedTours.slice(0, limit).map(serializeTourDates),
  };
}

export async function getClientToursByLookups(input: {
  slugs?: string[];
  ids?: string[];
}) {
  const slugs = Array.from(
    new Set((input.slugs ?? []).map((s) => s.trim()).filter(Boolean))
  ).slice(0, 20);
  const ids = Array.from(
    new Set((input.ids ?? []).map((s) => s.trim()).filter(Boolean))
  ).slice(0, 20);

  if (slugs.length === 0 && ids.length === 0) return [];

  const rows = await prisma.tour.findMany({
    where: {
      deleted: false,
      status: RecordStatus.ACTIVE,
      category: { deleted: false, status: RecordStatus.ACTIVE },
      OR: [
        ...(slugs.length > 0 ? [{ slug: { in: slugs } }] : []),
        ...(ids.length > 0 ? [{ id: { in: ids } }] : []),
      ],
    },
    select: CLIENT_TOUR_SELECT,
  });

  const serialized = rows.map(serializeTourDates);
  if (slugs.length > 0) {
    const bySlug = new Map(serialized.map((t) => [t.slug, t]));
    return slugs
      .map((s) => bySlug.get(s))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }
  const byId = new Map(serialized.map((t) => [t.id, t]));
  return ids
    .map((id) => byId.get(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
}
