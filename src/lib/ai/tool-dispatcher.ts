import type { Interactions } from "@google/genai";
import { slugify } from "@/lib/format";
import type { ClientUserPublic } from "@/lib/client-auth";
import type { AssistantTourContext, ToolCallRequest } from "@/lib/ai/types";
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
  step: Interactions.FunctionResultStep;
  isTourTool: boolean;
  isInfoTool: boolean;
}

const TOOL_STATUS_LABELS: Record<string, string> = {
  search_tours: "Đang tìm tour phù hợp trong hệ thống...",
  find_departures_with_quote: "Đang tính báo giá & kiểm tra chỗ trống...",
  compare_tours: "Đang tổng hợp bảng so sánh tour...",
  get_tour_details: "Đang tra cứu lịch trình chi tiết...",
  get_promotions_and_policies: "Đang kiểm tra mã ưu đãi & chính sách...",
  get_my_orders: "Đang tra cứu đơn đặt tour của bạn...",
};

export function getToolStatusLabel(toolName: string): string {
  return TOOL_STATUS_LABELS[toolName] || "Đang xử lý yêu cầu...";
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

function optString(val: unknown): string | undefined {
  return val ? String(val) : undefined;
}

function optNumber(val: unknown): number | undefined {
  return typeof val === "number" ? val : undefined;
}

function optBoolean(val: unknown): boolean | undefined {
  return typeof val === "boolean" ? val : undefined;
}

function dispatchSearchTours(
  args: Record<string, unknown>,
  tours: AssistantTourContext[],
  collectedTours: Map<string, AssistantTourContext>
) {
  const searchRes = executeSearchTours(
    {
      keyword: optString(args.keyword),
      themeTag: args.themeTag as SearchToursArgs["themeTag"],
      maxPriceVND: optNumber(args.maxPriceVND),
      minPriceVND: optNumber(args.minPriceVND),
      departureLocation: optString(args.departureLocation),
      dealOnly: optBoolean(args.dealOnly),
      sortBy: args.sortBy as SearchToursArgs["sortBy"],
      limit: optNumber(args.limit),
    },
    tours
  );
  searchRes.matchedContexts.forEach((t) => collectedTours.set(t.slug, t));
  return { totalMatched: searchRes.totalMatched, tours: searchRes.tours };
}

function dispatchFindDepartures(
  args: Record<string, unknown>,
  tours: AssistantTourContext[],
  collectedTours: Map<string, AssistantTourContext>
) {
  const quoteRes = executeFindDeparturesWithQuote(
    {
      keyword: optString(args.keyword),
      themeTag: args.themeTag as SearchToursArgs["themeTag"],
      adults: optNumber(args.adults),
      children: optNumber(args.children),
      babies: optNumber(args.babies),
      singleRooms: optNumber(args.singleRooms),
      maxTotalBudgetVND: optNumber(args.maxTotalBudgetVND),
      departureLocation: optString(args.departureLocation),
      departureMonth: optString(args.departureMonth),
      limit: optNumber(args.limit),
    },
    tours
  );
  quoteRes.matchedContexts.forEach((t) => collectedTours.set(t.slug, t));
  return {
    totalMatched: quoteRes.totalMatched,
    passengers: quoteRes.passengers,
    quotes: quoteRes.quotes,
  };
}

export async function executeSingleToolCall(
  call: ToolCallRequest,
  tours: AssistantTourContext[],
  currentUser: ClientUserPublic | null,
  collectedTours: Map<string, AssistantTourContext>
): Promise<ToolDispatchOutcome> {
  const { id, name, args } = call;
  let result: unknown = { error: "Unknown tool" };
  let isTourTool = false;
  let isInfoTool = false;

  if (name === "search_tours") {
    isTourTool = true;
    result = dispatchSearchTours(args, tours, collectedTours);
  } else if (name === "find_departures_with_quote") {
    isTourTool = true;
    result = dispatchFindDepartures(args, tours, collectedTours);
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
      slug: optString(args.slug),
      code: optString(args.code),
      keyword: optString(args.keyword),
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
      { orderCode: optString(args.orderCode) },
      currentUser
    );
  }

  return {
    step: {
      type: "function_result",
      call_id: id,
      name,
      result: JSON.stringify(result),
    },
    isTourTool,
    isInfoTool,
  };
}
