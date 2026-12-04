import { slugify } from "@/lib/format";
import type { AssistantTourContext } from "@/lib/ai/types";
import type { SearchToursArgs } from "@/lib/ai-tools/types";

const BEACH_KEYWORDS = [
  "bien",
  "dao",
  "phu quoc",
  "nha trang",
  "da nang",
  "ha long",
  "quy nhon",
  "con dao",
  "vung tau",
  "phan thiet",
  "mui ne",
  "cat ba",
  "ly son",
  "vinh",
];

const MOUNTAIN_KEYWORDS = [
  "nui",
  "sapa",
  "sa pa",
  "da lat",
  "ha giang",
  "fansipan",
  "moc chau",
  "ninh binh",
  "tam dao",
  "ba na",
  "yen tu",
  "cao nguyen",
  "san may",
];

const FOREIGN_KEYWORDS = [
  "nuoc ngoai",
  "quoc te",
  "chau a",
  "chau au",
  "nhat ban",
  "han quoc",
  "thai lan",
  "singapore",
  "trung quoc",
  "dai loan",
  "phap",
  "thuy si",
  "y ",
  "tokyo",
  "kyoto",
  "paris",
];

const NORTH_KEYWORDS = [
  "mien bac",
  "tay bac",
  "dong bac",
  "ha noi",
  "sapa",
  "sa pa",
  "lao cai",
  "fansipan",
  "ha long",
  "ninh binh",
  "yen tu",
  "ha giang",
  "moc chau",
  "tam dao",
  "cat ba",
];

const CENTRAL_KEYWORDS = [
  "mien trung",
  "da nang",
  "hoi an",
  "ba na",
  "hue",
  "quy nhon",
  "nha trang",
  "da lat",
  "phu yen",
];

const SOUTH_KEYWORDS = [
  "mien nam",
  "phu quoc",
  "con dao",
  "vung tau",
  "can tho",
  "mien tay",
  "tp hcm",
  "sai gon",
];

const KEYWORD_STOP_WORDS = new Set([
  "tour",
  "du",
  "lich",
  "di",
  "gia",
  "dinh",
]);

export function buildTourDestinationHaystack(tour: AssistantTourContext): string {
  return slugify(
    [
      tour.name,
      tour.code,
      tour.slug,
      tour.category?.name || tour.categoryName || "",
    ].join(" ")
  ).replace(/-/g, " ");
}

export function isBeachTour(tour: AssistantTourContext): boolean {
  const hay = buildTourDestinationHaystack(tour);
  const isCoastalException =
    hay.includes("ha long") ||
    hay.includes("nha trang") ||
    hay.includes("phu quoc") ||
    hay.includes("da nang");

  if (MOUNTAIN_KEYWORDS.some((kw) => hay.includes(kw)) && !isCoastalException) {
    return false;
  }
  return BEACH_KEYWORDS.some((kw) => hay.includes(kw));
}

export function isMountainTour(tour: AssistantTourContext): boolean {
  const hay = buildTourDestinationHaystack(tour);
  return MOUNTAIN_KEYWORDS.some((kw) => hay.includes(kw));
}

export function isForeignTour(tour: AssistantTourContext): boolean {
  const hay = buildTourDestinationHaystack(tour);
  return FOREIGN_KEYWORDS.some((kw) => hay.includes(kw));
}

export function isNorthTour(tour: AssistantTourContext): boolean {
  if (isForeignTour(tour)) return false;
  const hay = buildTourDestinationHaystack(tour);
  return NORTH_KEYWORDS.some((kw) => hay.includes(kw));
}

export function isCentralTour(tour: AssistantTourContext): boolean {
  if (isForeignTour(tour)) return false;
  const hay = buildTourDestinationHaystack(tour);
  return CENTRAL_KEYWORDS.some((kw) => hay.includes(kw));
}

export function isSouthTour(tour: AssistantTourContext): boolean {
  if (isForeignTour(tour)) return false;
  const hay = buildTourDestinationHaystack(tour);
  return SOUTH_KEYWORDS.some((kw) => hay.includes(kw));
}

const THEME_PREDICATES: Partial<
  Record<
    NonNullable<SearchToursArgs["themeTag"]>,
    (tour: AssistantTourContext) => boolean
  >
> = {
  bien: isBeachTour,
  nui: isMountainTour,
  "nuoc-ngoai": isForeignTour,
  "trong-nuoc": (t) => !isForeignTour(t),
  "mien-bac": isNorthTour,
  "mien-trung": isCentralTour,
  "mien-nam": isSouthTour,
};

export function filterByThemeAndKeyword(
  tours: AssistantTourContext[],
  themeTag?: SearchToursArgs["themeTag"],
  keyword?: string
): AssistantTourContext[] {
  const predicate = themeTag ? THEME_PREDICATES[themeTag] : undefined;
  const filtered = predicate ? tours.filter(predicate) : [...tours];

  if (!keyword?.trim()) return filtered;

  const tokens = slugify(keyword)
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !KEYWORD_STOP_WORDS.has(w));

  if (tokens.length === 0) return filtered;

  const exactMatches = filtered.filter((t) => {
    const hay = buildTourDestinationHaystack(t);
    return tokens.every((tok) => hay.includes(tok));
  });

  if (exactMatches.length > 0) return exactMatches;

  return filtered.filter((t) => {
    const hay = buildTourDestinationHaystack(t);
    return tokens.some((tok) => hay.includes(tok));
  });
}
