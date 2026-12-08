import { Prisma, RecordStatus } from "@prisma/client";
import { calcDiscountPercent } from "@/lib/format";
import {
  CLIENT_TOUR_SELECT,
  PRICE_RANGE_FILTERS,
  type NormalizedToursQuery,
  type RawDepartureRow,
  matchesSearchTerm,
  normalizeVietnameseText,
} from "@/lib/client-data/types";

export type QueryableTourRow = Prisma.TourGetPayload<{
  select: typeof CLIENT_TOUR_SELECT & { information: true };
}>;

export const ORDER_BY_MAP: Record<
  string,
  Prisma.TourOrderByWithRelationInput[]
> = {
  "price-asc": [{ priceNewAdult: "asc" }, { position: "asc" }],
  "price-desc": [{ priceNewAdult: "desc" }, { position: "asc" }],
  "rating-desc": [
    { ratingAvg: "desc" },
    { reviewCount: "desc" },
    { position: "asc" },
  ],
  "departure-asc": [{ departureDate: "asc" }, { position: "asc" }],
};

export function buildToursWhere(q: NormalizedToursQuery): Prisma.TourWhereInput {
  const andConditions: Prisma.TourWhereInput[] = [
    { deleted: false },
    { status: RecordStatus.ACTIVE },
    { category: { deleted: false, status: RecordStatus.ACTIVE } },
  ];

  if (q.categoryIds && q.categoryIds.length > 0) {
    andConditions.push({ categoryId: { in: q.categoryIds } });
  }
  if (q.durationBucket === "1-3") {
    andConditions.push({ durationDays: { lte: 3 } });
  } else if (q.durationBucket === "4-5") {
    andConditions.push({ durationDays: { gte: 4, lte: 5 } });
  } else if (q.durationBucket === "6+") {
    andConditions.push({ durationDays: { gte: 6 } });
  }
  if (q.hotelStar > 0) {
    andConditions.push({ hotelStar: { gte: q.hotelStar } });
  }

  if (q.minPrice > 0 || q.maxPrice > 0) {
    const priceCond: Prisma.IntFilter = {};
    if (q.minPrice > 0) priceCond.gte = q.minPrice;
    if (q.maxPrice > 0) priceCond.lte = q.maxPrice;
    andConditions.push({ priceNewAdult: priceCond });
  } else if (PRICE_RANGE_FILTERS[q.priceRange]) {
    andConditions.push({ priceNewAdult: PRICE_RANGE_FILTERS[q.priceRange] });
  }

  return { AND: andConditions };
}

function matchesVehicleFilter(
  tour: { vehicle: string; departures: RawDepartureRow[] },
  normVehicle: string
): boolean {
  const vehText = normalizeVietnameseText(
    `${tour.vehicle} ${tour.departures.map((d) => d.airline || "").join(" ")}`
  );
  if (normVehicle.includes("may bay")) {
    return (
      vehText.includes("may bay") ||
      vehText.includes("air") ||
      vehText.includes("vietjet") ||
      vehText.includes("bamboo")
    );
  }
  if (normVehicle.includes("o to")) {
    return vehText.includes("o to") || vehText.includes("xe");
  }
  if (normVehicle.includes("du thuyen")) {
    return vehText.includes("du thuyen") || vehText.includes("tau");
  }
  return vehText.includes(normVehicle);
}

interface DepartureFilterCriteria {
  normDepLoc: string;
  validDepartureDate: Date | null;
  monthPrefix: string;
  adult: number;
  child: number;
  baby: number;
}

function matchesDepartureRow(
  dep: RawDepartureRow,
  criteria: DepartureFilterCriteria
): boolean {
  if (criteria.normDepLoc) {
    const depLoc = normalizeVietnameseText(dep.departureLocation);
    if (
      !depLoc.includes(criteria.normDepLoc) &&
      !criteria.normDepLoc.includes(depLoc)
    ) {
      return false;
    }
  }
  if (
    criteria.validDepartureDate &&
    dep.departureDate < criteria.validDepartureDate
  ) {
    return false;
  }
  if (
    criteria.monthPrefix &&
    dep.departureDate.toISOString().slice(0, 7) !== criteria.monthPrefix
  ) {
    return false;
  }
  if (criteria.adult > 0 && dep.stockAdult < criteria.adult) return false;
  if (criteria.child > 0 && dep.stockChild < criteria.child) return false;
  if (criteria.baby > 0 && dep.stockBaby < criteria.baby) return false;
  return true;
}

function matchesTourScheduleAndStock(
  tour: QueryableTourRow,
  criteria: DepartureFilterCriteria
): boolean {
  const deps = tour.departures ?? [];
  if (deps.length > 0) {
    return deps.some((dep) => matchesDepartureRow(dep, criteria));
  }

  if (criteria.normDepLoc) {
    const locs = Array.isArray(tour.locations)
      ? tour.locations.map((l) => normalizeVietnameseText(String(l)))
      : [];
    const matched = locs.some(
      (l) => l.includes(criteria.normDepLoc) || criteria.normDepLoc.includes(l)
    );
    if (!matched) return false;
  }
  if (
    criteria.validDepartureDate &&
    (!tour.departureDate || tour.departureDate < criteria.validDepartureDate)
  ) {
    return false;
  }
  if (
    criteria.monthPrefix &&
    (!tour.departureDate ||
      tour.departureDate.toISOString().slice(0, 7) !== criteria.monthPrefix)
  ) {
    return false;
  }
  if (criteria.adult > 0 && tour.stockAdult < criteria.adult) return false;
  if (criteria.child > 0 && tour.stockChild < criteria.child) return false;
  if (criteria.baby > 0 && tour.stockBaby < criteria.baby) return false;
  return true;
}

function sortFilteredTours(
  tours: QueryableTourRow[],
  sort: string
): QueryableTourRow[] {
  if (sort === "deal") {
    return [...tours].sort(
      (a, b) =>
        calcDiscountPercent(b.priceAdult, b.priceNewAdult) -
        calcDiscountPercent(a.priceAdult, a.priceNewAdult)
    );
  }
  if (sort === "price-asc") {
    return [...tours].sort(
      (a, b) => a.priceNewAdult - b.priceNewAdult || a.position - b.position
    );
  }
  if (sort === "price-desc") {
    return [...tours].sort(
      (a, b) => b.priceNewAdult - a.priceNewAdult || a.position - b.position
    );
  }
  if (sort === "rating-desc") {
    return [...tours].sort(
      (a, b) =>
        (b.ratingAvg ?? 5) - (a.ratingAvg ?? 5) ||
        (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
    );
  }
  if (sort === "departure-asc") {
    return [...tours].sort((a, b) => {
      const da = a.departureDate
        ? a.departureDate.getTime()
        : Number.MAX_SAFE_INTEGER;
      const db = b.departureDate
        ? b.departureDate.getTime()
        : Number.MAX_SAFE_INTEGER;
      return da - db || a.position - b.position;
    });
  }
  return tours;
}

function buildScheduleCriteria(
  q: NormalizedToursQuery
): DepartureFilterCriteria | null {
  const parsedDate = q.departureDateRaw ? new Date(q.departureDateRaw) : null;
  const validDepartureDate =
    parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;
  if (validDepartureDate) {
    validDepartureDate.setHours(0, 0, 0, 0);
  }

  const monthPrefix = /^\d{4}-\d{2}$/.test(q.departureMonth)
    ? q.departureMonth
    : "";
  const normDepLoc = q.departureLocation
    ? normalizeVietnameseText(q.departureLocation)
    : "";

  const hasCriteria = Boolean(
    normDepLoc ||
      validDepartureDate ||
      monthPrefix ||
      q.adult > 0 ||
      q.child > 0 ||
      q.baby > 0
  );
  if (!hasCriteria) return null;

  return {
    normDepLoc,
    validDepartureDate,
    monthPrefix,
    adult: q.adult,
    child: q.child,
    baby: q.baby,
  };
}

export function applyPostFilters(
  allMatching: QueryableTourRow[],
  q: NormalizedToursQuery
): QueryableTourRow[] {
  const normVehicle = q.vehicle ? normalizeVietnameseText(q.vehicle) : "";

  let filtered = allMatching;
  if (q.keyword) {
    filtered = filtered.filter((t) => matchesSearchTerm(t, q.keyword));
  }
  if (q.destination) {
    filtered = filtered.filter((t) => matchesSearchTerm(t, q.destination));
  }
  if (q.dealOnly) {
    filtered = filtered.filter(
      (t) => calcDiscountPercent(t.priceAdult, t.priceNewAdult) > 0
    );
  }
  if (normVehicle) {
    filtered = filtered.filter((t) => matchesVehicleFilter(t, normVehicle));
  }
  if (q.tags.length > 0) {
    filtered = filtered.filter((t) => {
      const tourTags = Array.isArray(t.tags)
        ? t.tags.map((x) => String(x).toUpperCase())
        : [];
      return q.tags.every((reqTag) => tourTags.includes(reqTag.toUpperCase()));
    });
  }

  const scheduleCriteria = buildScheduleCriteria(q);
  if (scheduleCriteria) {
    filtered = filtered.filter((t) =>
      matchesTourScheduleAndStock(t, scheduleCriteria)
    );
  }

  return sortFilteredTours(filtered, q.sort);
}
