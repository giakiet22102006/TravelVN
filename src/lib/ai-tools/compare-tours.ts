import { formatCurrencyVND, slugify } from "@/lib/format";
import type { AssistantTourContext } from "@/lib/ai/types";
import { buildTourDestinationHaystack } from "@/lib/ai-tools/classifiers";
import { TOUR_TAG_LABELS } from "@/types/ota";

function formatTourComparisonLine(tour: AssistantTourContext, idx: number): string {
  const adultPrice = tour.priceNewAdult > 0 ? tour.priceNewAdult : tour.priceAdult;
  const childPrice =
    (tour.priceNewChild ?? 0) > 0
      ? tour.priceNewChild!
      : Math.round(adultPrice * 0.7);
  const locs =
    Array.isArray(tour.locations) && tour.locations.length > 0
      ? tour.locations.map(String).join(", ")
      : "Hà Nội";
  const tagNames = Array.isArray(tour.tags)
    ? tour.tags.map((tag) => TOUR_TAG_LABELS[String(tag)] || String(tag))
    : [];
  const stars = tour.hotelStar ? `${tour.hotelStar}★` : "Tiêu chuẩn";
  const ratingStr =
    (tour.reviewCount ?? 0) > 0
      ? `${(tour.ratingAvg ?? 5).toFixed(1)}★ (${tour.reviewCount} đánh giá)`
      : "Tour mới";

  return [
    `### ${idx + 1}. ${tour.name} (${tour.code})`,
    `- **Giá người lớn:** ${formatCurrencyVND(adultPrice)} | **Trẻ em:** ${formatCurrencyVND(childPrice)}`,
    `- **Thời lượng:** ${tour.time} | **Khách sạn:** ${stars} | **Phương tiện:** ${tour.vehicle || "Theo lịch trình"}`,
    `- **Điểm khởi hành:** ${locs} | **Đánh giá:** ${ratingStr}`,
    tagNames.length > 0 ? `- **Tiện ích:** ${tagNames.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function executeCompareTours(
  args: { tourCodesOrSlugs?: string[] },
  tours: AssistantTourContext[]
): {
  foundCount: number;
  comparisonText: string;
  tours: Array<{
    code: string;
    slug: string;
    name: string;
    priceAdultVND: number;
    priceChildVND: number;
    duration: string;
    hotelStar: number;
    vehicle: string;
    departures: string[];
    ratingAvg: number;
    reviewCount: number;
    tags: string[];
  }>;
  matchedContexts: AssistantTourContext[];
} {
  const inputs = Array.isArray(args.tourCodesOrSlugs)
    ? args.tourCodesOrSlugs.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const matchedMap = new Map<string, AssistantTourContext>();

  for (const raw of inputs) {
    const norm = slugify(raw).replace(/-/g, " ");
    const exact = tours.find(
      (t) =>
        t.code.toLowerCase() === raw.toLowerCase() ||
        t.slug.toLowerCase() === raw.toLowerCase()
    );
    if (exact) {
      matchedMap.set(exact.id, exact);
      continue;
    }
    const partial = tours.find((t) =>
      buildTourDestinationHaystack(t).includes(norm)
    );
    if (partial) {
      matchedMap.set(partial.id, partial);
    }
  }

  const matched = Array.from(matchedMap.values()).slice(0, 4);

  if (matched.length === 0) {
    return {
      foundCount: 0,
      comparisonText:
        "Không tìm thấy tour khớp mã hoặc tên để so sánh. Bạn hãy cung cấp tên điểm đến hoặc mã tour cụ thể nhé.",
      tours: [],
      matchedContexts: [],
    };
  }

  const comparisonLines = matched.map((t, idx) => formatTourComparisonLine(t, idx));

  return {
    foundCount: matched.length,
    comparisonText: comparisonLines.join("\n\n"),
    tours: matched.map((t) => {
      const adultPrice = t.priceNewAdult > 0 ? t.priceNewAdult : t.priceAdult;
      return {
        code: t.code,
        slug: t.slug,
        name: t.name,
        priceAdultVND: adultPrice,
        priceChildVND:
          (t.priceNewChild ?? 0) > 0
            ? t.priceNewChild!
            : Math.round(adultPrice * 0.7),
        duration: t.time,
        hotelStar: t.hotelStar ?? 4,
        vehicle: t.vehicle || "",
        departures: Array.isArray(t.locations) ? t.locations.map(String) : [],
        ratingAvg: t.ratingAvg ?? 5,
        reviewCount: t.reviewCount ?? 0,
        tags: Array.isArray(t.tags)
          ? t.tags.map((tag) => TOUR_TAG_LABELS[String(tag)] || String(tag))
          : [],
      };
    }),
    matchedContexts: matched,
  };
}
