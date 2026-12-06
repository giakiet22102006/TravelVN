import type { TourCardData } from "@/components/client/TourCard";
import type { TourAiReviewSummary } from "@/lib/ai";
import type { RatingBreakdownMap } from "@/lib/client-data";
import type { TourDeparturePublic } from "@/types/ota";

export interface ScheduleItem {
  title: string;
  description: string;
}

export interface TourDetailData extends TourCardData {
  information: string | null;
  images: unknown;
  schedules: unknown;
  routeWaypoints?: unknown;
  inclusions?: unknown;
  exclusions?: unknown;
  visaNotes?: string | null;
  pickupPoints?: unknown;
  priceChild: number;
  priceBaby: number;
  priceNewChild: number;
  priceNewBaby: number;
  stockChild: number;
  stockBaby: number;
  aiReviewSummary?: TourAiReviewSummary | unknown | null;
  category: {
    id: string;
    name: string;
    slug: string;
    parentId: string | null;
    parent?: {
      id: string;
      name: string;
      slug: string;
    } | null;
  };
}

export interface BookingFeedback {
  type: "success" | "error";
  text: string;
}

export interface LiveRatingStats {
  ratingAvg: number;
  reviewCount: number;
}

export interface PassengerTierConfig {
  name: string;
  label: string;
  oldPrice: number;
  unitPrice: number;
  qty: number;
  minQty: number;
  stock: number;
  setQty: (next: number) => void;
}

export const DEFAULT_BREAKDOWN: RatingBreakdownMap = {
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
};

export const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1000&q=80";

export function pickEarliestDepartureForCity(
  departures: TourDeparturePublic[],
  city: string
): TourDeparturePublic | null {
  if (departures.length === 0) return null;
  const byCity = departures.filter((d) => d.departureLocation === city);
  const pool = byCity.length > 0 ? byCity : departures;
  const sorted = [...pool].sort(
    (a, b) =>
      new Date(a.departureDate).getTime() - new Date(b.departureDate).getTime()
  );
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  const upcomingWithStock = sorted.find(
    (d) => new Date(d.departureDate).getTime() >= cutoff && d.stockAdult > 0
  );
  if (upcomingWithStock) return upcomingWithStock;
  const upcoming = sorted.find(
    (d) => new Date(d.departureDate).getTime() >= cutoff
  );
  return upcoming ?? sorted[0] ?? null;
}

export function dedupeGalleryImages(
  avatar: string | null | undefined,
  images: unknown
): string[] {
  const imgs = Array.isArray(images)
    ? (images as string[]).filter(Boolean)
    : [];
  const combined = [avatar, ...imgs].filter(
    (x): x is string => typeof x === "string" && x.length > 0
  );

  const seenKeys = new Set<string>();
  const unique: string[] = [];
  for (const rawUrl of combined) {
    const dedupeKey = /^https?:\/\//i.test(rawUrl)
      ? rawUrl.split("?")[0]
      : rawUrl;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    unique.push(rawUrl);
  }

  return unique.length > 0 ? unique : [FALLBACK_IMAGE];
}
