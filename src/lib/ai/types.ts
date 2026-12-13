import type { TourDeparturePublic } from "@/types/ota";
import type { SearchToursArgs } from "@/lib/ai-tools/types";

export type SentimentLabel = "POSITIVE" | "NEUTRAL" | "NEGATIVE";

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  sentiment: SentimentLabel;
  source: "gemini" | "heuristic";
}

export interface TourAiReviewSummary {
  overview: string;
  pros: string[];
  cons: string[];
  tips: string;
  updatedAt: string;
  reviewCountSnapshot: number;
  source: "gemini" | "heuristic";
}

export interface AssistantTourContext {
  id: string;
  code: string;
  name: string;
  slug: string;
  avatar: string | null;
  priceNewAdult: number;
  priceAdult: number;
  priceNewChild?: number;
  priceNewBaby?: number;
  stockAdult?: number;
  stockChild?: number;
  stockBaby?: number;
  nextDepartureId?: string;
  nextDepartureLocation?: string;
  quoteTotalVND?: number;
  quoteSummary?: string;
  quoteAdults?: number;
  quoteChildren?: number;
  quoteBabies?: number;
  time: string;
  vehicle?: string;
  locations?: unknown;
  departureDate: string | Date | null;
  ratingAvg?: number;
  reviewCount?: number;
  durationDays?: number;
  hotelStar?: number;
  singleRoomSurcharge?: number;
  tags?: unknown;
  departures?: TourDeparturePublic[];
  category?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  categoryName?: string;
}

export interface AssistantChatResponse {
  reply: string;
  recommendedTours: AssistantTourContext[];
  source: "gemini" | "heuristic" | "guardrail";
}

export interface AssistantStreamCallbacks {
  onDelta?: (text: string) => void;
  onStatus?: (label: string) => void;
}

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ToolCallRequest {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ReviewSummaryInput {
  rating: number;
  comment: string;
  isVerifiedBooking: boolean;
}

export interface ExtractedIntent {
  adults: number;
  children: number;
  babies: number;
  singleRooms: number;
  hasGroupIntent: boolean;
  maxBudgetVND: number | null;
  themeTag?: SearchToursArgs["themeTag"];
  departureLocation?: string;
  departureMonth?: string;
  keyword?: string;
  wantsCompare: boolean;
}
