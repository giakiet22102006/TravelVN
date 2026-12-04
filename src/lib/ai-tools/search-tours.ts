import { slugify } from "@/lib/format";
import type { AssistantTourContext } from "@/lib/ai/types";
import type { SearchToursArgs } from "@/lib/ai-tools/types";
import { filterByThemeAndKeyword } from "@/lib/ai-tools/classifiers";

function getEffectiveAdultPrice(tour: AssistantTourContext): number {
  return tour.priceNewAdult > 0 ? tour.priceNewAdult : tour.priceAdult;
}

function getDiscountRatio(tour: AssistantTourContext): number {
  if (tour.priceAdult <= 0 || tour.priceNewAdult <= 0) return 0;
  return (tour.priceAdult - tour.priceNewAdult) / tour.priceAdult;
}

function matchesDepartureLocation(
  tour: AssistantTourContext,
  depNorm: string
): boolean {
  const depLocs =
    tour.departures && tour.departures.length > 0
      ? tour.departures.map((d) =>
          slugify(d.departureLocation).replace(/-/g, " ")
        )
      : Array.isArray(tour.locations)
        ? tour.locations.map((l) => slugify(String(l)).replace(/-/g, " "))
        : [];

  return depLocs.some((l) => l.includes(depNorm) || depNorm.includes(l));
}

function sortSearchResults(
  tours: AssistantTourContext[],
  sortBy?: SearchToursArgs["sortBy"]
): void {
  if (sortBy === "price-asc") {
    tours.sort((a, b) => getEffectiveAdultPrice(a) - getEffectiveAdultPrice(b));
    return;
  }
  if (sortBy === "price-desc") {
    tours.sort((a, b) => getEffectiveAdultPrice(b) - getEffectiveAdultPrice(a));
    return;
  }
  if (sortBy === "rating-desc") {
    tours.sort(
      (a, b) =>
        (b.ratingAvg ?? 5) - (a.ratingAvg ?? 5) ||
        (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
    );
    return;
  }
  if (sortBy === "discount-desc") {
    tours.sort((a, b) => getDiscountRatio(b) - getDiscountRatio(a));
  }
}

export function executeSearchTours(
  args: SearchToursArgs,
  tours: AssistantTourContext[]
): {
  totalMatched: number;
  tours: Array<{
    slug: string;
    code: string;
    name: string;
    category: string;
    priceAdultVND: number;
    originalPriceVND: number;
    duration: string;
    vehicle: string;
    departures: string[];
    ratingAvg: number;
    reviewCount: number;
  }>;
  matchedContexts: AssistantTourContext[];
} {
  let filtered = filterByThemeAndKeyword(tours, args.themeTag, args.keyword);

  if (args.maxPriceVND && args.maxPriceVND > 0) {
    const maxPrice = args.maxPriceVND;
    filtered = filtered.filter((t) => getEffectiveAdultPrice(t) <= maxPrice);
  }

  if (args.minPriceVND && args.minPriceVND > 0) {
    const minPrice = args.minPriceVND;
    filtered = filtered.filter((t) => getEffectiveAdultPrice(t) >= minPrice);
  }

  if (args.departureLocation?.trim()) {
    const depNorm = slugify(args.departureLocation).replace(/-/g, " ");
    filtered = filtered.filter((t) => matchesDepartureLocation(t, depNorm));
  }

  if (args.dealOnly) {
    filtered = filtered.filter(
      (t) =>
        t.priceAdult > 0 && t.priceNewAdult > 0 && t.priceNewAdult < t.priceAdult
    );
  }

  sortSearchResults(filtered, args.sortBy);

  const limit = Math.min(Math.max(Number(args.limit) || 5, 1), 8);
  const sliced = filtered.slice(0, limit);

  return {
    totalMatched: filtered.length,
    tours: sliced.map((t) => ({
      slug: t.slug,
      code: t.code,
      name: t.name,
      category: t.category?.name || t.categoryName || "",
      priceAdultVND: getEffectiveAdultPrice(t),
      originalPriceVND: t.priceAdult,
      duration: t.time,
      vehicle: t.vehicle || "",
      departures: Array.isArray(t.locations)
        ? t.locations.map((x) => String(x))
        : [],
      ratingAvg: t.ratingAvg ?? 5,
      reviewCount: t.reviewCount ?? 0,
    })),
    matchedContexts: sliced,
  };
}
