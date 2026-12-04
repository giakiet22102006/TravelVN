import type { AssistantTourContext, ExtractedIntent } from "@/lib/ai/types";
import {
  type SearchToursArgs,
  buildTourDestinationHaystack,
  isBeachTour,
  isCentralTour,
  isForeignTour,
  isMountainTour,
  isNorthTour,
  isSouthTour,
} from "@/lib/ai-tools";

const QUERY_STOP_WORDS = new Set([
  "tour",
  "di",
  "cho",
  "minh",
  "toi",
  "co",
  "nao",
  "bao",
  "nhieu",
  "duoi",
  "trieu",
  "hoac",
  "hay",
  "giup",
]);

export const DESTINATION_CUES = [
  "phu quoc",
  "da nang",
  "hoi an",
  "nha trang",
  "ha long",
  "sapa",
  "sa pa",
  "da lat",
  "ninh binh",
  "quy nhon",
  "ha giang",
  "con dao",
  "vung tau",
  "nhat ban",
  "han quoc",
  "singapore",
  "thai lan",
  "chau au",
  "trung quoc",
  "dai loan",
  "tokyo",
  "paris",
];

function parseMaxBudgetVND(normalizedQuery: string): number | null {
  const underMatch = normalizedQuery.match(
    /(?:duoi|tam|khoang|toi da|khong qua)\s*(\d+(?:[.,]\d+)?)\s*(?:trieu|tr|m)/
  );
  if (underMatch) {
    return Number(underMatch[1].replace(",", ".")) * 1_000_000;
  }

  const genericMillion = normalizedQuery.match(
    /(\d+(?:[.,]\d+)?)\s*(?:trieu|tr)\b/
  );
  if (genericMillion && !normalizedQuery.includes("tren")) {
    return Number(genericMillion[1].replace(",", ".")) * 1_000_000;
  }

  return null;
}

function scoreRegionAndTheme(
  tour: AssistantTourContext,
  normalizedQuery: string
): number {
  let score = 0;

  if (normalizedQuery.includes("bien")) {
    score += isBeachTour(tour) ? 35 : isMountainTour(tour) ? -60 : -25;
  }
  if (normalizedQuery.includes("nui")) {
    score += isMountainTour(tour) ? 35 : isBeachTour(tour) ? -50 : 0;
  }
  if (
    normalizedQuery.includes("mien bac") ||
    normalizedQuery.includes("tay bac") ||
    normalizedQuery.includes("dong bac")
  ) {
    score += isNorthTour(tour) ? 40 : -55;
  }
  if (normalizedQuery.includes("mien trung")) {
    score += isCentralTour(tour) ? 40 : -55;
  }
  if (normalizedQuery.includes("mien nam")) {
    score += isSouthTour(tour) ? 40 : -55;
  }
  if (normalizedQuery.includes("nuoc ngoai")) {
    score += isForeignTour(tour) ? 30 : -35;
  }
  if (normalizedQuery.includes("trong nuoc")) {
    score += !isForeignTour(tour) ? 25 : -35;
  }

  return score;
}

export function scoreTourForQuery(
  tour: AssistantTourContext,
  normalizedQuery: string,
  maxBudget: number | null
): number {
  const price = tour.priceNewAdult > 0 ? tour.priceNewAdult : tour.priceAdult;
  const destHay = buildTourDestinationHaystack(tour);
  let score = 0;

  if (maxBudget !== null) {
    score += price <= maxBudget ? 25 : price <= maxBudget * 1.15 ? 5 : -40;
  }

  const queryTokens = normalizedQuery
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !QUERY_STOP_WORDS.has(w));
  for (const token of queryTokens) {
    if (destHay.includes(token)) score += 14;
  }

  score += scoreRegionAndTheme(tour, normalizedQuery);

  if (
    normalizedQuery.includes("danh gia") ||
    normalizedQuery.includes("tot nhat") ||
    normalizedQuery.includes("hot")
  ) {
    score += (tour.ratingAvg ?? 5) * 3 + Math.min(10, tour.reviewCount ?? 0);
  }

  if (
    normalizedQuery.includes("giam gia") ||
    normalizedQuery.includes("re") ||
    normalizedQuery.includes("khuyen mai")
  ) {
    const discountPct =
      tour.priceAdult > price && price > 0
        ? Math.round(((tour.priceAdult - price) / tour.priceAdult) * 100)
        : 0;
    score += discountPct;
  }

  return score + Math.min(5, tour.reviewCount ?? 0);
}

function extractDepartureLocation(normalizedQuery: string): string | undefined {
  if (
    normalizedQuery.includes("tu ha noi") ||
    normalizedQuery.includes("khoi hanh ha noi")
  ) {
    return "Hà Nội";
  }
  if (
    normalizedQuery.includes("tu ho chi minh") ||
    normalizedQuery.includes("tu sai gon") ||
    normalizedQuery.includes("tu tphcm") ||
    normalizedQuery.includes("tu tp hcm")
  ) {
    return "Hồ Chí Minh";
  }
  if (normalizedQuery.includes("tu da nang")) return "Đà Nẵng";
  if (normalizedQuery.includes("tu nha trang")) return "Nha Trang";
  return undefined;
}

function extractDepartureMonth(normalizedQuery: string): string | undefined {
  const monthMatch = normalizedQuery.match(
    /thang\s*(\d{1,2})(?:\s*[/\-]\s*(\d{4}))?/
  );
  if (!monthMatch) return undefined;

  const m = Number(monthMatch[1]);
  if (m < 1 || m > 12) return undefined;

  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const y = monthMatch[2]
    ? Number(monthMatch[2])
    : m < curM
      ? curY + 1
      : curY;
  return `${y}-${String(m).padStart(2, "0")}`;
}

function extractThemeTag(
  normalizedQuery: string
): SearchToursArgs["themeTag"] | undefined {
  if (normalizedQuery.includes("bien") || normalizedQuery.includes("dao")) {
    return "bien";
  }
  if (normalizedQuery.includes("nui") || normalizedQuery.includes("cao nguyen")) {
    return "nui";
  }
  if (
    normalizedQuery.includes("nuoc ngoai") ||
    normalizedQuery.includes("quoc te")
  ) {
    return "nuoc-ngoai";
  }
  if (
    normalizedQuery.includes("trong nuoc") ||
    normalizedQuery.includes("noi dia")
  ) {
    return "trong-nuoc";
  }
  if (
    normalizedQuery.includes("mien bac") ||
    normalizedQuery.includes("tay bac") ||
    normalizedQuery.includes("dong bac")
  ) {
    return "mien-bac";
  }
  if (normalizedQuery.includes("mien trung")) return "mien-trung";
  if (normalizedQuery.includes("mien nam")) return "mien-nam";
  return undefined;
}

export function extractVietnameseIntent(
  normalizedQuery: string
): ExtractedIntent {
  const adultMatch = normalizedQuery.match(
    /(\d+)\s*(?:nguoi lon|nl|ng lon|khach lon)\b/
  );
  const childMatch = normalizedQuery.match(/(\d+)\s*(?:tre em|te|be)\b/);
  const babyMatch = normalizedQuery.match(/(\d+)\s*(?:em be|eb|so sinh)\b/);
  const singleRoomMatch = normalizedQuery.match(
    /(\d+)\s*(?:phong don|p don)\b/
  );
  const totalPeopleMatch = normalizedQuery.match(
    /(?:nhom|gia dinh|doan)\s*(\d+)\s*(?:nguoi|khach)\b/
  );

  let adults = adultMatch ? Number(adultMatch[1]) : 1;
  if (!adultMatch && totalPeopleMatch) {
    adults = Math.max(1, Number(totalPeopleMatch[1]));
  } else if (!adultMatch && normalizedQuery.includes("cap doi")) {
    adults = 2;
  }

  const departureMonth = extractDepartureMonth(normalizedQuery);
  const matchedDests = DESTINATION_CUES.filter((kw) =>
    normalizedQuery.includes(kw)
  );

  const hasGroupIntent =
    Boolean(adultMatch) ||
    Boolean(childMatch) ||
    Boolean(babyMatch) ||
    Boolean(singleRoomMatch) ||
    Boolean(totalPeopleMatch) ||
    normalizedQuery.includes("gia dinh") ||
    normalizedQuery.includes("bao gia") ||
    normalizedQuery.includes("tong chi phi") ||
    normalizedQuery.includes("cap doi") ||
    Boolean(departureMonth);

  return {
    adults,
    children: childMatch ? Number(childMatch[1]) : 0,
    babies: babyMatch ? Number(babyMatch[1]) : 0,
    singleRooms: singleRoomMatch ? Number(singleRoomMatch[1]) : 0,
    hasGroupIntent,
    maxBudgetVND: parseMaxBudgetVND(normalizedQuery),
    themeTag: extractThemeTag(normalizedQuery),
    departureLocation: extractDepartureLocation(normalizedQuery),
    departureMonth,
    keyword: matchedDests.length === 1 ? matchedDests[0] : undefined,
    wantsCompare: normalizedQuery.includes("so sanh"),
  };
}
