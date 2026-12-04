import type { ClientCategoryFlatItem } from "@/components/client/ClientLayoutShell";
import type { TourCardData } from "@/components/client/TourCard";

export interface InitialToursResult {
  tours: TourCardData[];
  total: number;
  page: number;
  totalPages: number;
  categoryInfo: ClientCategoryFlatItem | null;
}

export interface CatalogFilterDraft {
  category: string;
  destination: string;
  departureLocation: string;
  departureDate: string;
  departureMonth: string;
  adult: number;
  child: number;
  baby: number;
  minPrice: number;
  maxPrice: number;
  durationBucket: string;
  vehicle: string;
  hotelStar: number;
  selectedTags: string[];
  dealOnly: boolean;
}

export interface CatalogFilterChip {
  id: string;
  label: string;
  onRemove: () => void;
}

export type CatalogQueryOverrides = Record<
  string,
  string | number | boolean | null
>;

export const DEPARTURE_LOCATIONS = [
  "Hà Nội",
  "Đà Nẵng",
  "Hồ Chí Minh",
  "Nha Trang",
];

export const SLIDER_MIN = 0;
export const SLIDER_MAX = 70_000_000;
export const SLIDER_STEP = 500_000;

export const PRICE_PRESETS = [
  { label: "< 3tr", min: 0, max: 3_000_000 },
  { label: "3–7tr", min: 3_000_000, max: 7_000_000 },
  { label: "7–15tr", min: 7_000_000, max: 15_000_000 },
  { label: "15–30tr", min: 15_000_000, max: 30_000_000 },
  { label: "> 30tr", min: 30_000_000, max: SLIDER_MAX },
];

export const DURATION_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "1-3", label: "1–3 ngày" },
  { value: "4-5", label: "4–5 ngày" },
  { value: "6+", label: "6+ ngày" },
];

export const VEHICLE_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "Máy bay", label: "Máy bay" },
  { value: "Ô tô", label: "Ô tô" },
  { value: "Du thuyền", label: "Du thuyền" },
];

export const HOTEL_STAR_OPTIONS = [
  { value: 0, label: "Tất cả" },
  { value: 3, label: "Từ 3★" },
  { value: 4, label: "Từ 4★" },
  { value: 5, label: "5★" },
];

export const FACET_TAGS = [
  "NO_SHOP",
  "BAY_THANG",
  "GIA_DINH",
  "NGHI_DUONG",
] as const;

export const LEGACY_PRICE_LABELS: Record<string, string> = {
  "under-2m": "Dưới 2 triệu",
  lt2: "Dưới 2 triệu",
  "2m-4m": "Từ 2 - 4 triệu",
  "2to4": "Từ 2 - 4 triệu",
  "4m-8m": "Từ 4 - 8 triệu",
  "4to8": "Từ 4 - 8 triệu",
  "over-8m": "Trên 8 triệu",
  gt8: "Trên 8 triệu",
};

export const SORT_TABS = [
  { key: "", label: "Xem tất cả" },
  { key: "deal", label: "Khuyến Mại Hot" },
  { key: "price-asc", label: "Giá tăng dần" },
  { key: "price-desc", label: "Giá giảm dần" },
  { key: "rating-desc", label: "Đánh giá cao" },
  { key: "departure-asc", label: "Khởi hành gần nhất" },
];

export function getUpcomingMonths(
  count = 6
): Array<{ value: string; label: string }> {
  const vnFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  });
  const [yrStr, moStr] = vnFmt.format(new Date()).split("-");
  const baseYear = Number(yrStr) || 2026;
  const baseMonth = (Number(moStr) || 1) - 1;

  const result: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const totalMonths = baseYear * 12 + baseMonth + i;
    const y = Math.floor(totalMonths / 12);
    const m = (totalMonths % 12) + 1;
    const mm = String(m).padStart(2, "0");
    result.push({
      value: `${y}-${mm}`,
      label: `Tháng ${mm}/${y}`,
    });
  }
  return result;
}

export function clampPrice(val: number, fallback: number): number {
  if (!Number.isFinite(val) || val < SLIDER_MIN) return fallback;
  return Math.min(SLIDER_MAX, Math.round(val / SLIDER_STEP) * SLIDER_STEP);
}
