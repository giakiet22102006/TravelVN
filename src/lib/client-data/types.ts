import { Prisma, RecordStatus } from "@prisma/client";
import type { TourDeparturePublic } from "@/types/ota";

export interface CategoryFlatItem {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  avatar: string | null;
  position: number;
  description: string | null;
  depth?: number;
}

export interface CategoryTreeItem extends CategoryFlatItem {
  children: CategoryTreeItem[];
}

export interface WebsiteInfoData {
  id: string;
  websiteName: string;
  phone: string;
  email: string;
  address: string;
  logo: string | null;
  favicon: string | null;
}

export const DEFAULT_WEBSITE_INFO: WebsiteInfoData = {
  id: "default",
  websiteName: "VN.TRAVEL",
  phone: "1900 6868",
  email: "contact@vn.travel.com",
  address: "285 Cách Mạng Tháng Tám, Quận 10, TP.HCM",
  logo: null,
  favicon: null,
};

export interface TourReviewUser {
  id: string;
  fullName: string;
  avatar: string | null;
}

export interface TourReviewItem {
  id: string;
  tourId: string;
  userId: string;
  rating: number;
  comment: string;
  images?: string[];
  isVerifiedBooking: boolean;
  aiSentiment: string;
  adminReply: string | null;
  repliedAt: string | null;
  createdAt: string;
  user: TourReviewUser;
}

export type RatingBreakdownMap = Record<1 | 2 | 3 | 4 | 5, number>;

export interface ClientToursQueryInput {
  categorySlug?: string;
  keyword?: string;
  destination?: string;
  departureLocation?: string;
  departureDate?: string;
  departureMonth?: string;
  adult?: number;
  child?: number;
  baby?: number;
  priceRange?: string;
  minPrice?: number;
  maxPrice?: number;
  durationBucket?: string;
  vehicle?: string;
  hotelStar?: number;
  tags?: string[];
  dealOnly?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

export interface NormalizedToursQuery {
  categoryIds: string[] | null;
  keyword: string;
  destination: string;
  departureLocation: string;
  departureDateRaw: string;
  departureMonth: string;
  adult: number;
  child: number;
  baby: number;
  priceRange: string;
  minPrice: number;
  maxPrice: number;
  durationBucket: string;
  vehicle: string;
  hotelStar: number;
  tags: string[];
  dealOnly: boolean;
  sort: string;
  page: number;
  limit: number;
}

export interface ClientNewsItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  avatar: string | null;
  featured: boolean;
  views: number;
  relatedDestination: string | null;
  position: number;
  publishedAt: string;
}

export interface ClientNewsDetailItem extends ClientNewsItem {
  content: string;
  createdBy: { fullName: string } | null;
}

export interface ClientNewsQueryInput {
  category?: string;
  keyword?: string;
  page?: number;
  limit?: number;
}

export const PRICE_RANGE_FILTERS: Record<string, Prisma.IntFilter> = {
  "under-2m": { lt: 2000000 },
  lt2: { lt: 2000000 },
  "2m-4m": { gte: 2000000, lte: 4000000 },
  "2to4": { gte: 2000000, lte: 4000000 },
  "4m-8m": { gt: 4000000, lte: 8000000 },
  "4to8": { gt: 4000000, lte: 8000000 },
  "over-8m": { gt: 8000000 },
  gt8: { gt: 8000000 },
};

export const CLIENT_DEPARTURE_SELECT = {
  id: true,
  tourId: true,
  code: true,
  departureDate: true,
  returnDate: true,
  departureLocation: true,
  airline: true,
  flightOut: true,
  flightBack: true,
  hotelStar: true,
  priceAdult: true,
  priceChild: true,
  priceBaby: true,
  priceNewAdult: true,
  priceNewChild: true,
  priceNewBaby: true,
  singleRoomSurcharge: true,
  stockAdult: true,
  stockChild: true,
  stockBaby: true,
} satisfies Prisma.TourDepartureSelect;

export const CLIENT_TOUR_SELECT = {
  id: true,
  code: true,
  name: true,
  slug: true,
  categoryId: true,
  position: true,
  avatar: true,
  priceAdult: true,
  priceChild: true,
  priceBaby: true,
  priceNewAdult: true,
  priceNewChild: true,
  priceNewBaby: true,
  stockAdult: true,
  stockChild: true,
  stockBaby: true,
  locations: true,
  time: true,
  vehicle: true,
  departureDate: true,
  ratingAvg: true,
  reviewCount: true,
  durationDays: true,
  hotelStar: true,
  singleRoomSurcharge: true,
  tags: true,
  departures: {
    where: { status: RecordStatus.ACTIVE },
    orderBy: [{ departureDate: "asc" }],
    select: CLIENT_DEPARTURE_SELECT,
  },
  category: {
    select: { id: true, name: true, slug: true },
  },
} satisfies Prisma.TourSelect;

export type RawDepartureRow = Prisma.TourDepartureGetPayload<{
  select: typeof CLIENT_DEPARTURE_SELECT;
}>;

export function serializeDeparture(dep: RawDepartureRow): TourDeparturePublic {
  return {
    ...dep,
    departureDate: dep.departureDate.toISOString(),
    returnDate: dep.returnDate ? dep.returnDate.toISOString() : null,
  };
}

export function serializeTourDates<
  T extends {
    departureDate?: Date | string | null;
    departures?: RawDepartureRow[];
  }
>(
  tour: T
): Omit<T, "departureDate" | "departures"> & {
  departureDate: string | null;
  departures?: TourDeparturePublic[];
} {
  return {
    ...tour,
    departureDate: tour.departureDate
      ? new Date(tour.departureDate).toISOString()
      : null,
    ...(tour.departures
      ? { departures: tour.departures.map(serializeDeparture) }
      : {}),
  };
}

export function normalizeVietnameseText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < 4 || b.length < 4) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    edits++;
    if (edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= 1;
}

export function matchesSearchTerm(
  tour: { name: string; code: string; slug: string; information?: string | null },
  rawTerm: string
): boolean {
  const normTerm = normalizeVietnameseText(rawTerm);
  if (!normTerm) return true;

  const haystack = normalizeVietnameseText(
    `${tour.name} ${tour.code} ${tour.slug.replace(/-/g, " ")} ${tour.information || ""}`
  );
  const compactHaystack = haystack.replace(/\s+/g, "");
  const compactTerm = normTerm.replace(/\s+/g, "");

  if (haystack.includes(normTerm) || compactHaystack.includes(compactTerm)) {
    return true;
  }

  const queryTokens = normTerm.split(" ").filter(Boolean);
  const candidateTokens = haystack.split(" ").filter(Boolean);

  return queryTokens.every((qt) =>
    candidateTokens.some(
      (ct) =>
        ct === qt ||
        (qt.length >= 4 && ct.includes(qt)) ||
        editDistanceAtMostOne(qt, ct)
    )
  );
}
