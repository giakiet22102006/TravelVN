import { formatCurrencyVND, formatDateVN, slugify } from "@/lib/format";
import type { AssistantTourContext } from "@/lib/ai/types";
import type { FindDeparturesWithQuoteArgs } from "@/lib/ai-tools/types";
import { filterByThemeAndKeyword } from "@/lib/ai-tools/classifiers";
import type { TourDeparturePublic } from "@/types/ota";

interface PassengerCounts {
  adults: number;
  children: number;
  babies: number;
  singleRooms: number;
}

interface QuoteFilterCriteria extends PassengerCounts {
  normDepLoc: string;
  monthPrefix: string;
  nowMs: number;
}

interface QuotedEntry {
  tour: AssistantTourContext;
  dep: TourDeparturePublic | null;
  adultUnit: number;
  childUnit: number;
  babyUnit: number;
  surcharge: number;
  quoteTotalVND: number;
  quoteSummary: string;
  depLocation: string;
  depDateStr: string | null;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
}

function matchesDeparture(
  dep: TourDeparturePublic,
  criteria: QuoteFilterCriteria
): boolean {
  if (criteria.normDepLoc) {
    const dLoc = slugify(dep.departureLocation).replace(/-/g, " ");
    if (!dLoc.includes(criteria.normDepLoc) && !criteria.normDepLoc.includes(dLoc)) {
      return false;
    }
  }
  if (criteria.monthPrefix && !dep.departureDate.startsWith(criteria.monthPrefix)) {
    return false;
  }
  return (
    dep.stockAdult >= criteria.adults &&
    dep.stockChild >= criteria.children &&
    dep.stockBaby >= criteria.babies
  );
}

function matchesLegacyTour(
  tour: AssistantTourContext,
  criteria: QuoteFilterCriteria
): boolean {
  if (criteria.normDepLoc) {
    const locs = Array.isArray(tour.locations)
      ? tour.locations.map((l) => slugify(String(l)).replace(/-/g, " "))
      : [];
    const locMatched = locs.some(
      (l) => l.includes(criteria.normDepLoc) || criteria.normDepLoc.includes(l)
    );
    if (!locMatched) return false;
  }
  if (criteria.monthPrefix) {
    const dtStr = tour.departureDate
      ? new Date(tour.departureDate).toISOString().slice(0, 7)
      : "";
    if (dtStr !== criteria.monthPrefix) return false;
  }
  return (
    (tour.stockAdult ?? 10) >= criteria.adults &&
    (tour.stockChild ?? 5) >= criteria.children &&
    (tour.stockBaby ?? 5) >= criteria.babies
  );
}

function resolveTourQuoteEntry(
  tour: AssistantTourContext,
  criteria: QuoteFilterCriteria,
  maxTotalBudgetVND?: number
): QuotedEntry | null {
  const deps = Array.isArray(tour.departures) ? tour.departures : [];
  let chosenDep: TourDeparturePublic | null = null;

  if (deps.length > 0) {
    const matchingDeps = deps.filter((d) => matchesDeparture(d, criteria));
    if (matchingDeps.length === 0) return null;
    const upcoming = matchingDeps.find(
      (d) => new Date(d.departureDate).getTime() >= criteria.nowMs
    );
    chosenDep = upcoming || matchingDeps[0];
  } else if (!matchesLegacyTour(tour, criteria)) {
    return null;
  }

  const adultUnit = chosenDep
    ? chosenDep.priceNewAdult > 0
      ? chosenDep.priceNewAdult
      : chosenDep.priceAdult
    : tour.priceNewAdult > 0
      ? tour.priceNewAdult
      : tour.priceAdult;

  const childUnit = chosenDep
    ? chosenDep.priceNewChild > 0
      ? chosenDep.priceNewChild
      : chosenDep.priceChild
    : (tour.priceNewChild ?? 0) > 0
      ? tour.priceNewChild!
      : Math.round(adultUnit * 0.7);

  const babyUnit = chosenDep
    ? chosenDep.priceNewBaby > 0
      ? chosenDep.priceNewBaby
      : chosenDep.priceBaby
    : tour.priceNewBaby ?? 0;

  const surcharge = chosenDep
    ? chosenDep.singleRoomSurcharge
    : tour.singleRoomSurcharge ?? 500_000;

  const quoteTotalVND =
    criteria.adults * adultUnit +
    criteria.children * childUnit +
    criteria.babies * babyUnit +
    criteria.singleRooms * surcharge;

  if (maxTotalBudgetVND && maxTotalBudgetVND > 0 && quoteTotalVND > maxTotalBudgetVND) {
    return null;
  }

  const paxParts = [`${criteria.adults} NL`];
  if (criteria.children > 0) paxParts.push(`${criteria.children} TE`);
  if (criteria.babies > 0) paxParts.push(`${criteria.babies} EB`);
  if (criteria.singleRooms > 0) paxParts.push(`${criteria.singleRooms} P.đơn`);

  const quoteSummary = `${paxParts.join(", ")} · Tổng ${formatCurrencyVND(quoteTotalVND)}`;
  const fallbackLoc =
    Array.isArray(tour.locations) && tour.locations[0]
      ? String(tour.locations[0])
      : "Hà Nội";

  return {
    tour,
    dep: chosenDep,
    adultUnit,
    childUnit,
    babyUnit,
    surcharge,
    quoteTotalVND,
    quoteSummary,
    depLocation: chosenDep?.departureLocation || fallbackLoc,
    depDateStr: chosenDep?.departureDate
      ? chosenDep.departureDate
      : tour.departureDate
        ? new Date(tour.departureDate).toISOString()
        : null,
    stockAdult: chosenDep?.stockAdult ?? tour.stockAdult ?? 10,
    stockChild: chosenDep?.stockChild ?? tour.stockChild ?? 5,
    stockBaby: chosenDep?.stockBaby ?? tour.stockBaby ?? 5,
  };
}

export function executeFindDeparturesWithQuote(
  args: FindDeparturesWithQuoteArgs,
  tours: AssistantTourContext[]
): {
  totalMatched: number;
  passengers: PassengerCounts;
  quotes: Array<{
    slug: string;
    code: string;
    name: string;
    departureId?: string;
    departureCode?: string;
    departureDate: string;
    departureLocation: string;
    duration: string;
    priceAdultVND: number;
    priceChildVND: number;
    priceBabyVND: number;
    singleRoomSurchargeVND: number;
    quoteTotalVND: number;
    quoteSummary: string;
    remainingAdultStock: number;
  }>;
  matchedContexts: AssistantTourContext[];
} {
  const adults = Math.max(1, Math.floor(Number(args.adults) || 1));
  const children = Math.max(0, Math.floor(Number(args.children) || 0));
  const babies = Math.max(0, Math.floor(Number(args.babies) || 0));
  const singleRooms = Math.max(0, Math.floor(Number(args.singleRooms) || 0));

  const candidates = filterByThemeAndKeyword(tours, args.themeTag, args.keyword);
  const criteria: QuoteFilterCriteria = {
    adults,
    children,
    babies,
    singleRooms,
    normDepLoc: args.departureLocation
      ? slugify(args.departureLocation).replace(/-/g, " ")
      : "",
    monthPrefix:
      args.departureMonth && /^\d{4}-\d{2}$/.test(args.departureMonth.trim())
        ? args.departureMonth.trim()
        : "",
    nowMs: Date.now() - 24 * 3600 * 1000,
  };

  const results: QuotedEntry[] = [];
  for (const tour of candidates) {
    const entry = resolveTourQuoteEntry(tour, criteria, args.maxTotalBudgetVND);
    if (entry) results.push(entry);
  }

  results.sort(
    (a, b) =>
      a.quoteTotalVND - b.quoteTotalVND ||
      (b.tour.ratingAvg ?? 5) - (a.tour.ratingAvg ?? 5)
  );

  const limit = Math.min(Math.max(Number(args.limit) || 4, 1), 6);
  const sliced = results.slice(0, limit);

  const matchedContexts: AssistantTourContext[] = sliced.map((entry) => ({
    ...entry.tour,
    priceNewAdult: entry.adultUnit,
    priceNewChild: entry.childUnit,
    priceNewBaby: entry.babyUnit,
    stockAdult: entry.stockAdult,
    stockChild: entry.stockChild,
    stockBaby: entry.stockBaby,
    departureDate: entry.depDateStr,
    nextDepartureId: entry.dep?.id,
    nextDepartureLocation: entry.depLocation,
    quoteTotalVND: entry.quoteTotalVND,
    quoteSummary: entry.quoteSummary,
    quoteAdults: adults,
    quoteChildren: children,
    quoteBabies: babies,
  }));

  return {
    totalMatched: results.length,
    passengers: { adults, children, babies, singleRooms },
    quotes: sliced.map((entry) => ({
      slug: entry.tour.slug,
      code: entry.tour.code,
      name: entry.tour.name,
      departureId: entry.dep?.id,
      departureCode: entry.dep?.code,
      departureDate: formatDateVN(entry.depDateStr),
      departureLocation: entry.depLocation,
      duration: entry.tour.time,
      priceAdultVND: entry.adultUnit,
      priceChildVND: entry.childUnit,
      priceBabyVND: entry.babyUnit,
      singleRoomSurchargeVND: entry.surcharge,
      quoteTotalVND: entry.quoteTotalVND,
      quoteSummary: entry.quoteSummary,
      remainingAdultStock: entry.stockAdult,
    })),
    matchedContexts,
  };
}
