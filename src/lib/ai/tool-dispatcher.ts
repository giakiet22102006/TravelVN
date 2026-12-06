import { slugify } from "@/lib/format";
import type { ClientUserPublic } from "@/lib/client-auth";
import type { AssistantTourContext, GeminiPart } from "@/lib/ai/types";
import {
  type SearchToursArgs,
  executeCompareTours,
  executeFindDeparturesWithQuote,
  executeGetMyOrders,
  executeGetPromotionsAndPolicies,
  executeGetTourDetails,
  executeSearchTours,
} from "@/lib/ai-tools";

export interface ToolDispatchOutcome {
  part: GeminiPart;
  isTourTool: boolean;
  isInfoTool: boolean;
}

export function resolveRecommendedTours(
  finalText: string,
  calledTourTool: boolean,
  calledInfoOnlyTool: boolean,
  collectedTours: Map<string, AssistantTourContext>,
  tours: AssistantTourContext[]
): AssistantTourContext[] {
  const normReply = slugify(finalText).replace(/-/g, " ");
  const isMentioned = (t: AssistantTourContext) =>
    normReply.includes(slugify(t.code).replace(/-/g, " ")) ||
    normReply.includes(slugify(t.name).replace(/-/g, " "));

  if (calledTourTool && collectedTours.size > 0) {
    const allCollected = Array.from(collectedTours.values());
    const mentioned = allCollected.filter(isMentioned);
    return (mentioned.length > 0 ? mentioned : allCollected).slice(0, 3);
  }

  if (calledInfoOnlyTool) return [];

  if (collectedTours.size > 0) {
    return Array.from(collectedTours.values()).slice(0, 3);
  }

  return tours.filter(isMentioned).slice(0, 3);
}

export async function executeSingleToolCall(
  part: GeminiPart,
  tours: AssistantTourContext[],
  currentUser: ClientUserPublic | null,
  collectedTours: Map<string, AssistantTourContext>
): Promise<ToolDispatchOutcome> {
  const fc = part.functionCall!;
  const name = fc.name;
  const args = (fc.args || {}) as Record<string, unknown>;
  let result: unknown = { error: "Unknown tool" };
  let isTourTool = false;
  let isInfoTool = false;

  if (name === "search_tours") {
    isTourTool = true;
    const searchRes = executeSearchTours(
      {
        keyword: args.keyword ? String(args.keyword) : undefined,
        themeTag: args.themeTag as SearchToursArgs["themeTag"],
        maxPriceVND:
          typeof args.maxPriceVND === "number" ? args.maxPriceVND : undefined,
        minPriceVND:
          typeof args.minPriceVND === "number" ? args.minPriceVND : undefined,
        departureLocation: args.departureLocation
          ? String(args.departureLocation)
          : undefined,
        dealOnly: typeof args.dealOnly === "boolean" ? args.dealOnly : undefined,
        sortBy: args.sortBy as SearchToursArgs["sortBy"],
        limit: typeof args.limit === "number" ? args.limit : undefined,
      },
      tours
    );
    searchRes.matchedContexts.forEach((t) => collectedTours.set(t.slug, t));
    result = { totalMatched: searchRes.totalMatched, tours: searchRes.tours };
  } else if (name === "find_departures_with_quote") {
    isTourTool = true;
    const quoteRes = executeFindDeparturesWithQuote(
      {
        keyword: args.keyword ? String(args.keyword) : undefined,
        themeTag: args.themeTag as SearchToursArgs["themeTag"],
        adults: typeof args.adults === "number" ? args.adults : undefined,
        children: typeof args.children === "number" ? args.children : undefined,
        babies: typeof args.babies === "number" ? args.babies : undefined,
        singleRooms:
          typeof args.singleRooms === "number" ? args.singleRooms : undefined,
        maxTotalBudgetVND:
          typeof args.maxTotalBudgetVND === "number"
            ? args.maxTotalBudgetVND
            : undefined,
        departureLocation: args.departureLocation
          ? String(args.departureLocation)
          : undefined,
        departureMonth: args.departureMonth
          ? String(args.departureMonth)
          : undefined,
        limit: typeof args.limit === "number" ? args.limit : undefined,
      },
      tours
    );
    quoteRes.matchedContexts.forEach((t) => collectedTours.set(t.slug, t));
    result = {
      totalMatched: quoteRes.totalMatched,
      passengers: quoteRes.passengers,
      quotes: quoteRes.quotes,
    };
  } else if (name === "compare_tours") {
    isTourTool = true;
    const rawList = Array.isArray(args.tourCodesOrSlugs)
      ? args.tourCodesOrSlugs.map(String)
      : [];
    const compareRes = executeCompareTours({ tourCodesOrSlugs: rawList }, tours);
    compareRes.matchedContexts.forEach((t) => collectedTours.set(t.slug, t));
    result = {
      foundCount: compareRes.foundCount,
      comparisonText: compareRes.comparisonText,
      tours: compareRes.tours,
    };
  } else if (name === "get_tour_details") {
    isTourTool = true;
    const detailRes = await executeGetTourDetails({
      slug: args.slug ? String(args.slug) : undefined,
      code: args.code ? String(args.code) : undefined,
      keyword: args.keyword ? String(args.keyword) : undefined,
    });
    if (detailRes.tourContext) {
      collectedTours.set(detailRes.tourContext.slug, detailRes.tourContext);
    }
    result = { found: detailRes.found, tour: detailRes.tour };
  } else if (name === "get_promotions_and_policies") {
    isInfoTool = true;
    result = await executeGetPromotionsAndPolicies({
      topic: args.topic as
        | "coupons"
        | "cancellation"
        | "payment"
        | "all"
        | undefined,
    });
  } else if (name === "get_my_orders") {
    isInfoTool = true;
    result = await executeGetMyOrders(
      { orderCode: args.orderCode ? String(args.orderCode) : undefined },
      currentUser
    );
  }

  return {
    part: { functionResponse: { name, response: { result } } },
    isTourTool,
    isInfoTool,
  };
}
