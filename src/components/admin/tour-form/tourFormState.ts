import {
  linesToStringArray,
  stringArrayToLines,
} from "../TourPoliciesFields";
import type { TourFormData, TourScheduleItem } from "../TourForm";

export interface CategoryOption {
  id: string;
  name: string;
  parentId: string | null;
}

export interface TourFormValues {
  name: string;
  categoryId: string;
  position: number;
  status: "ACTIVE" | "INACTIVE";
  avatar: string;
  images: string[];
  priceAdult: number;
  priceChild: number;
  priceBaby: number;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  locations: string[];
  time: string;
  vehicle: string;
  departureDate: string;
  information: string;
  durationDays: number;
  hotelStar: number;
  singleRoomSurcharge: number;
  tagsInput: string;
  inclusionsText: string;
  exclusionsText: string;
  pickupPointsText: string;
  visaNotes: string;
  schedules: TourScheduleItem[];
}

export const LOCATION_OPTIONS = [
  "Hà Nội",
  "Đà Nẵng",
  "Nha Trang",
  "Hồ Chí Minh",
  "Phú Quốc",
  "Sapa",
];

export function buildIndentedCategories(
  categories: CategoryOption[],
  parentId: string | null = null,
  prefix = ""
): Array<{ id: string; label: string }> {
  const result: Array<{ id: string; label: string }> = [];
  for (const cat of categories) {
    if ((cat.parentId || null) === parentId) {
      result.push({ id: cat.id, label: `${prefix}${cat.name}` });
      result.push(
        ...buildIndentedCategories(categories, cat.id, `${prefix}-- `)
      );
    }
  }
  return result;
}

const DEFAULT_TOUR_FORM: TourFormValues = {
  name: "",
  categoryId: "",
  position: 1,
  status: "ACTIVE",
  avatar: "",
  images: [],
  priceAdult: 0,
  priceChild: 0,
  priceBaby: 0,
  priceNewAdult: 0,
  priceNewChild: 0,
  priceNewBaby: 0,
  stockAdult: 0,
  stockChild: 0,
  stockBaby: 0,
  locations: ["Hà Nội"],
  time: "",
  vehicle: "",
  departureDate: "",
  information: "",
  durationDays: 3,
  hotelStar: 4,
  singleRoomSurcharge: 500000,
  tagsInput: "",
  inclusionsText: "",
  exclusionsText: "",
  pickupPointsText: "",
  visaNotes: "",
  schedules: [{ title: "", description: "" }],
};

export function createInitialTourState(data?: TourFormData): TourFormValues {
  if (!data) return { ...DEFAULT_TOUR_FORM };

  return {
    ...DEFAULT_TOUR_FORM,
    ...data,
    status: data.status || "ACTIVE",
    locations: data.locations || ["Hà Nội"],
    images: data.images || [],
    durationDays: data.durationDays ?? 3,
    hotelStar: data.hotelStar ?? 4,
    singleRoomSurcharge: data.singleRoomSurcharge ?? 500000,
    tagsInput: Array.isArray(data.tags) ? data.tags.join(", ") : "",
    inclusionsText: stringArrayToLines(data.inclusions),
    exclusionsText: stringArrayToLines(data.exclusions),
    pickupPointsText: stringArrayToLines(data.pickupPoints),
    visaNotes: data.visaNotes || "",
    schedules:
      data.schedules && data.schedules.length > 0
        ? data.schedules
        : [{ title: "", description: "" }],
  };
}

function extractMetaPatch(
  item: Record<string, unknown>
): Partial<TourFormValues> {
  const patch: Partial<TourFormValues> = {};
  if (typeof item.durationDays === "number")
    patch.durationDays = item.durationDays;
  if (typeof item.hotelStar === "number") patch.hotelStar = item.hotelStar;
  if (typeof item.singleRoomSurcharge === "number") {
    patch.singleRoomSurcharge = item.singleRoomSurcharge;
  }
  if (Array.isArray(item.tags)) {
    patch.tagsInput = item.tags.map(String).join(", ");
  }
  if (Array.isArray(item.inclusions)) {
    patch.inclusionsText = stringArrayToLines(item.inclusions);
  }
  if (Array.isArray(item.exclusions)) {
    patch.exclusionsText = stringArrayToLines(item.exclusions);
  }
  if (Array.isArray(item.pickupPoints)) {
    patch.pickupPointsText = stringArrayToLines(item.pickupPoints);
  }
  if (typeof item.visaNotes === "string") patch.visaNotes = item.visaNotes;
  return patch;
}

export function extractHydratedTourPatch(
  item: Record<string, unknown>
): Partial<TourFormValues> {
  const pricingPatch: Partial<TourFormValues> = {
    priceAdult: Number(item.priceAdult) || 0,
    priceChild: Number(item.priceChild) || 0,
    priceBaby: Number(item.priceBaby) || 0,
    priceNewAdult: Number(item.priceNewAdult) || 0,
    priceNewChild: Number(item.priceNewChild) || 0,
    priceNewBaby: Number(item.priceNewBaby) || 0,
    stockAdult: Number(item.stockAdult) || 0,
    stockChild: Number(item.stockChild) || 0,
    stockBaby: Number(item.stockBaby) || 0,
  };
  if (typeof item.departureDate === "string" && item.departureDate) {
    pricingPatch.departureDate = item.departureDate.slice(0, 10);
  }
  return { ...extractMetaPatch(item), ...pricingPatch };
}

export function validateTourPrices(form: TourFormValues): string | null {
  const pricePairs = [
    { label: "Người lớn", oldVal: form.priceAdult, newVal: form.priceNewAdult },
    { label: "Trẻ em", oldVal: form.priceChild, newVal: form.priceNewChild },
    { label: "Em bé", oldVal: form.priceBaby, newVal: form.priceNewBaby },
  ];
  for (const { label, oldVal, newVal } of pricePairs) {
    if (oldVal < 0 || newVal < 0) {
      return `Giá ${label.toLowerCase()} không được là số âm.`;
    }
    if (oldVal > 0 && newVal > oldVal) {
      return `Giá mới (${label}) không được lớn hơn giá cũ.`;
    }
  }
  return null;
}

export function buildTourSubmitPayload(
  form: TourFormValues,
  enhanceUrl: (url: string, w: number, q: number) => string
) {
  const parsedTags = Array.from(
    new Set(
      form.tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
  return {
    name: form.name,
    categoryId: form.categoryId,
    position: form.position,
    status: form.status,
    avatar: form.avatar ? enhanceUrl(form.avatar, 1600, 90) : null,
    images: form.images.map((img) => enhanceUrl(img, 1600, 90)),
    priceAdult: form.priceAdult,
    priceChild: form.priceChild,
    priceBaby: form.priceBaby,
    priceNewAdult: form.priceNewAdult,
    priceNewChild: form.priceNewChild,
    priceNewBaby: form.priceNewBaby,
    stockAdult: form.stockAdult,
    stockChild: form.stockChild,
    stockBaby: form.stockBaby,
    locations: form.locations,
    time: form.time,
    vehicle: form.vehicle,
    departureDate: form.departureDate || null,
    information: form.information,
    durationDays: form.durationDays,
    hotelStar: form.hotelStar,
    singleRoomSurcharge: form.singleRoomSurcharge,
    tags: parsedTags,
    inclusions: linesToStringArray(form.inclusionsText),
    exclusions: linesToStringArray(form.exclusionsText),
    pickupPoints: linesToStringArray(form.pickupPointsText),
    visaNotes: form.visaNotes.trim() || null,
    schedules: form.schedules.filter(
      (s) => s.title.trim() || s.description.trim()
    ),
  };
}
