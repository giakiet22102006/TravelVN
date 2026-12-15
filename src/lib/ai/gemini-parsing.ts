import type { Interactions } from "@google/genai";
import type { ClientUserPublic } from "@/lib/client-auth";
import type {
  AssistantStreamCallbacks,
  AssistantTourContext,
  ChatHistoryTurn,
} from "@/lib/ai/types";

export type ToolRoundResult =
  | { kind: "done"; reply: string; recommendedTours: AssistantTourContext[] }
  | {
      kind: "continue";
      interactionId: string;
      nextInput: Interactions.FunctionResultStep[];
    }
  | { kind: "retry_model" }
  | { kind: "abort" };

export interface ToolLoopState {
  tours: AssistantTourContext[];
  currentUser: ClientUserPublic | null;
  collectedTours: Map<string, AssistantTourContext>;
  flags: { calledTourTool: boolean; calledInfoOnlyTool: boolean };
  callbacks?: AssistantStreamCallbacks;
}

export interface StreamRoundAccumulator {
  interactionId: string;
  finalText: string;
  emittedText: boolean;
  streamError: unknown;
  pendingCalls: Map<
    number,
    { id: string; name: string; args: Record<string, unknown>; rawArgs: string }
  >;
}

export function resolveThinkingLevel(
  model: string,
  mode: "json" | "chat"
): Interactions.ThinkingLevel {
  // Gemini 4 models reject "minimal"; use "low" for fast interactive latency.
  if (model.startsWith("gemini-4-")) {
    return "low";
  }
  return mode === "json" ? "minimal" : "low";
}

export function extractHttpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const record = err as Record<string, unknown>;
  const raw = record.status ?? record.statusCode;
  return typeof raw === "number" ? raw : undefined;
}

export function isAuthAbortStatus(status: number | undefined): boolean {
  return status === 401 || status === 403;
}

export function parseJsonPayload<T>(rawText: string): T | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  return JSON.parse(cleaned) as T;
}

export function buildInitialSteps(
  history: ChatHistoryTurn[],
  userMessage: string
): Interactions.Step[] {
  const steps: Interactions.Step[] = history.slice(-6).map((h) =>
    h.role === "assistant"
      ? {
          type: "model_output",
          content: [{ type: "text", text: h.content.slice(0, 600) }],
        }
      : {
          type: "user_input",
          content: [{ type: "text", text: h.content.slice(0, 600) }],
        }
  );
  steps.push({
    type: "user_input",
    content: [{ type: "text", text: userMessage }],
  });
  return steps;
}

export function parsePendingCallArgs(
  initialArgs: Record<string, unknown>,
  rawArgs: string
): Record<string, unknown> {
  if (Object.keys(initialArgs).length > 0 || !rawArgs.trim()) {
    return initialArgs;
  }
  try {
    const parsed = JSON.parse(rawArgs);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function applyStreamEvent(
  event: Interactions.InteractionSSEEvent,
  acc: StreamRoundAccumulator,
  callbacks?: AssistantStreamCallbacks
): void {
  if (event.event_type === "interaction.created") {
    acc.interactionId = event.interaction.id || acc.interactionId;
    return;
  }
  if (
    event.event_type === "step.start" &&
    event.step.type === "function_call"
  ) {
    acc.pendingCalls.set(event.index, {
      id: event.step.id,
      name: event.step.name,
      args: (event.step.arguments || {}) as Record<string, unknown>,
      rawArgs: "",
    });
    return;
  }
  if (event.event_type === "step.delta") {
    if (event.delta.type === "text" && event.delta.text) {
      acc.finalText += event.delta.text;
      acc.emittedText = true;
      callbacks?.onDelta?.(event.delta.text);
    } else if (
      event.delta.type === "arguments_delta" &&
      event.delta.arguments
    ) {
      const entry = acc.pendingCalls.get(event.index);
      if (entry) entry.rawArgs += event.delta.arguments;
    }
    return;
  }
  if (event.event_type === "error") {
    acc.streamError = event.error;
  }
}
