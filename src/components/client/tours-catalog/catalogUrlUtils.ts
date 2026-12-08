import type { ClientCategoryFlatItem } from "@/components/client/ClientLayoutShell";
import { formatCurrencyVND } from "@/lib/format";
import { TOUR_TAG_LABELS } from "@/types/ota";
import {
  DURATION_OPTIONS,
  LEGACY_PRICE_LABELS,
  SLIDER_MAX,
  SLIDER_MIN,
  type CatalogFilterChip,
  type CatalogQueryOverrides,
} from "./types";

export interface ParsedUrlFilters {
  category: string;
  destination: string;
  departureLocation: string;
  departureDate: string;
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
  deal: boolean;
  sort: string;
  page: number;
}

export function buildApiQueryString(u: ParsedUrlFilters): string {
  const apiParams = new URLSearchParams();
  if (u.category) apiParams.set("category", u.category);
  if (u.destination) apiParams.set("destination", u.destination);
  if (u.departureLocation) {
    apiParams.set("departureLocation", u.departureLocation);
  }
  if (u.departureDate) apiParams.set("departureDate", u.departureDate);
  if (u.departureMonth) apiParams.set("departureMonth", u.departureMonth);
  if (u.adult > 0) apiParams.set("adult", String(u.adult));
  if (u.child > 0) apiParams.set("child", String(u.child));
  if (u.baby > 0) apiParams.set("baby", String(u.baby));
  if (u.priceRange) apiParams.set("priceRange", u.priceRange);
  if (u.minPrice > SLIDER_MIN) apiParams.set("minPrice", String(u.minPrice));
  if (u.maxPrice < SLIDER_MAX) apiParams.set("maxPrice", String(u.maxPrice));
  if (u.durationBucket) apiParams.set("durationBucket", u.durationBucket);
  if (u.vehicle) apiParams.set("vehicle", u.vehicle);
  if (u.hotelStar > 0) apiParams.set("hotelStar", String(u.hotelStar));
  if (u.tags.length > 0) apiParams.set("tags", u.tags.join(","));
  if (u.deal) apiParams.set("deal", "true");
  if (u.sort) apiParams.set("sort", u.sort);
  apiParams.set("page", String(u.page));
  apiParams.set("limit", "9");
  return apiParams.toString();
}

function buildLocationAndScheduleChips(
  u: ParsedUrlFilters,
  categories: ClientCategoryFlatItem[],
  navigateWithParams: (overrides: CatalogQueryOverrides) => void
): CatalogFilterChip[] {
  const chips: CatalogFilterChip[] = [];

  if (u.category) {
    const catName =
      categories.find((c) => c.slug === u.category)?.name || u.category;
    chips.push({
      id: "category",
      label: `Danh mục: ${catName}`,
      onRemove: () => navigateWithParams({ category: null, page: 1 }),
    });
  }
  if (u.destination) {
    chips.push({
      id: "destination",
      label: `Điểm đến: ${u.destination}`,
      onRemove: () => navigateWithParams({ destination: null, page: 1 }),
    });
  }
  if (u.departureLocation) {
    chips.push({
      id: "departureLocation",
      label: `Khởi hành: ${u.departureLocation}`,
      onRemove: () => navigateWithParams({ departureLocation: null, page: 1 }),
    });
  }
  if (u.departureDate) {
    chips.push({
      id: "departureDate",
      label: `Ngày đi: ${u.departureDate}`,
      onRemove: () => navigateWithParams({ departureDate: null, page: 1 }),
    });
  }
  if (u.departureMonth) {
    const [y, m] = u.departureMonth.split("-");
    chips.push({
      id: "departureMonth",
      label: y && m ? `Tháng ${m}/${y}` : u.departureMonth,
      onRemove: () => navigateWithParams({ departureMonth: null, page: 1 }),
    });
  }
  if (u.adult > 0 || u.child > 0 || u.baby > 0) {
    const parts = [
      u.adult > 0 ? `${u.adult} NL` : "",
      u.child > 0 ? `${u.child} TE` : "",
      u.baby > 0 ? `${u.baby} EB` : "",
    ].filter(Boolean);
    chips.push({
      id: "passengers",
      label: `Khách: ${parts.join(", ")}`,
      onRemove: () =>
        navigateWithParams({ adult: null, child: null, baby: null, page: 1 }),
    });
  }

  return chips;
}

function buildPricingAndAttributeChips(
  u: ParsedUrlFilters,
  navigateWithParams: (overrides: CatalogQueryOverrides) => void
): CatalogFilterChip[] {
  const chips: CatalogFilterChip[] = [];

  if (u.minPrice > SLIDER_MIN || u.maxPrice < SLIDER_MAX) {
    chips.push({
      id: "price",
      label: `Giá: ${formatCurrencyVND(u.minPrice)} – ${formatCurrencyVND(
        u.maxPrice
      )}`,
      onRemove: () =>
        navigateWithParams({ minPrice: null, maxPrice: null, page: 1 }),
    });
  } else if (u.priceRange) {
    chips.push({
      id: "priceRange",
      label: `Mức giá: ${LEGACY_PRICE_LABELS[u.priceRange] || u.priceRange}`,
      onRemove: () => navigateWithParams({ priceRange: null, page: 1 }),
    });
  }
  if (u.durationBucket) {
    const durLabel =
      DURATION_OPTIONS.find((d) => d.value === u.durationBucket)?.label ||
      u.durationBucket;
    chips.push({
      id: "durationBucket",
      label: `Thời lượng: ${durLabel}`,
      onRemove: () => navigateWithParams({ durationBucket: null, page: 1 }),
    });
  }
  if (u.vehicle) {
    chips.push({
      id: "vehicle",
      label: `Phương tiện: ${u.vehicle}`,
      onRemove: () => navigateWithParams({ vehicle: null, page: 1 }),
    });
  }
  if (u.hotelStar > 0) {
    chips.push({
      id: "hotelStar",
      label:
        u.hotelStar === 5 ? "Khách sạn 5★" : `Khách sạn từ ${u.hotelStar}★`,
      onRemove: () => navigateWithParams({ hotelStar: null, page: 1 }),
    });
  }
  for (const tag of u.tags) {
    chips.push({
      id: `tag-${tag}`,
      label: TOUR_TAG_LABELS[tag] || tag,
      onRemove: () => {
        const nextTags = u.tags.filter((t) => t !== tag);
        navigateWithParams({
          tags: nextTags.length > 0 ? nextTags.join(",") : null,
          page: 1,
        });
      },
    });
  }
  if (u.deal) {
    chips.push({
      id: "deal",
      label: "Đang giảm giá",
      onRemove: () =>
        navigateWithParams({
          deal: null,
          sort: u.sort === "deal" ? null : u.sort || null,
          page: 1,
        }),
    });
  }

  return chips;
}

export function buildActiveFilterChips(
  u: ParsedUrlFilters,
  categories: ClientCategoryFlatItem[],
  navigateWithParams: (overrides: CatalogQueryOverrides) => void
): CatalogFilterChip[] {
  return [
    ...buildLocationAndScheduleChips(u, categories, navigateWithParams),
    ...buildPricingAndAttributeChips(u, navigateWithParams),
  ];
}
