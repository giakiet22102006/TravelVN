export type {
  AssistantPageContext,
  SearchToursArgs,
  FindDeparturesWithQuoteArgs,
} from "@/lib/ai-tools/types";

export {
  buildTourDestinationHaystack,
  isBeachTour,
  isMountainTour,
  isForeignTour,
  isNorthTour,
  isCentralTour,
  isSouthTour,
} from "@/lib/ai-tools/classifiers";

export { detectGuardrailViolation } from "@/lib/ai-tools/guardrails";
export { executeSearchTours } from "@/lib/ai-tools/search-tours";
export { executeFindDeparturesWithQuote } from "@/lib/ai-tools/departures-quote";
export { executeCompareTours } from "@/lib/ai-tools/compare-tours";
export { executeGetTourDetails } from "@/lib/ai-tools/tour-details";
export {
  executeGetPromotionsAndPolicies,
  executeGetMyOrders,
} from "@/lib/ai-tools/orders-policy";
export { GEMINI_TOOL_DECLARATIONS } from "@/lib/ai-tools/declarations";
