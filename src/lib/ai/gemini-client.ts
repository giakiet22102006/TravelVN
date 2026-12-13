import { GoogleGenAI, type Interactions } from "@google/genai";
import type { ClientUserPublic } from "@/lib/client-auth";
import type {
  AssistantStreamCallbacks,
  AssistantTourContext,
  ChatHistoryTurn,
  ToolCallRequest,
} from "@/lib/ai/types";
import {
  executeSingleToolCall,
  getToolStatusLabel,
  resolveRecommendedTours,
} from "@/lib/ai/tool-dispatcher";
import { GEMINI_TOOL_DECLARATIONS } from "@/lib/ai-tools";
import { logger } from "@/lib/logger";

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
];

let cachedClientKey = "";
let cachedClient: GoogleGenAI | null = null;

function getGenAIClient(apiKey: string): GoogleGenAI {
  if (cachedClient && cachedClientKey === apiKey) {
    return cachedClient;
  }
  cachedClient = new GoogleGenAI({ apiKey });
  cachedClientKey = apiKey;
  return cachedClient;
}

function getGeminiModelChain(): string[] {
  const preferred = (process.env.GEMINI_MODEL || "").trim();
  if (!preferred) return DEFAULT_GEMINI_MODELS;
  return [preferred, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== preferred)];
}

export function getGeminiApiKey(): string {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ""
  ).trim();
}

function resolveThinkingLevel(
  model: string,
  mode: "json" | "chat"
): Interactions.ThinkingLevel {
  // Gemini 4 models reject "minimal"; use "low" for fast interactive latency.
  if (model.startsWith("gemini-4-")) {
    return "low";
  }
  return mode === "json" ? "minimal" : "low";
}

function extractHttpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const record = err as Record<string, unknown>;
  const raw = record.status ?? record.statusCode;
  return typeof raw === "number" ? raw : undefined;
}

function isAuthAbortStatus(status: number | undefined): boolean {
  return status === 401 || status === 403;
}

function parseJsonPayload<T>(rawText: string): T | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;
  return JSON.parse(cleaned) as T;
}

export async function callGeminiJson<T>(
  prompt: string,
  systemInstruction: string,
  timeoutMs = 12000,
  jsonSchema?: Record<string, unknown>
): Promise<T | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const client = getGenAIClient(apiKey);
  const models = getGeminiModelChain();
  const deadline = Date.now() + timeoutMs;

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 800) break;

    const startedAt = Date.now();
    try {
      const interaction = await client.interactions.create(
        {
          model,
          input: prompt,
          system_instruction: systemInstruction,
          store: false,
          generation_config: {
            thinking_level: resolveThinkingLevel(model, "json"),
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            ...(jsonSchema ? { schema: jsonSchema } : {}),
          },
        },
        { timeout_ms: Math.min(remaining, 8000) }
      );

      const text = interaction.output_text;
      if (!text) continue;
      const parsed = parseJsonPayload<T>(text);
      if (parsed !== null) return parsed;
    } catch (err) {
      const status = extractHttpStatus(err);
      logger.warn(
        "[AI callGeminiJson] Interactions error",
        { model, status, latencyMs: Date.now() - startedAt },
        err
      );
      if (isAuthAbortStatus(status)) return null;
    }
  }

  return null;
}

type ToolRoundResult =
  | { kind: "done"; reply: string; recommendedTours: AssistantTourContext[] }
  | {
      kind: "continue";
      interactionId: string;
      nextInput: Interactions.FunctionResultStep[];
    }
  | { kind: "retry_model" }
  | { kind: "abort" };

interface ToolLoopState {
  tours: AssistantTourContext[];
  currentUser: ClientUserPublic | null;
  collectedTours: Map<string, AssistantTourContext>;
  flags: { calledTourTool: boolean; calledInfoOnlyTool: boolean };
  callbacks?: AssistantStreamCallbacks;
}

function buildInitialSteps(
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

async function dispatchCollectedToolCalls(
  calls: ToolCallRequest[],
  interactionId: string,
  state: ToolLoopState
): Promise<ToolRoundResult> {
  if (!interactionId) return { kind: "retry_model" };
  state.callbacks?.onStatus?.(getToolStatusLabel(calls[0].name));

  const outcomes = await Promise.all(
    calls.map((call) =>
      executeSingleToolCall(
        call,
        state.tours,
        state.currentUser,
        state.collectedTours
      )
    )
  );
  for (const outcome of outcomes) {
    if (outcome.isTourTool) state.flags.calledTourTool = true;
    if (outcome.isInfoTool) state.flags.calledInfoOnlyTool = true;
  }

  return {
    kind: "continue",
    interactionId,
    nextInput: outcomes.map((o) => o.step),
  };
}

function parsePendingCallArgs(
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

interface StreamRoundAccumulator {
  interactionId: string;
  finalText: string;
  emittedText: boolean;
  streamError: unknown;
  pendingCalls: Map<
    number,
    { id: string; name: string; args: Record<string, unknown>; rawArgs: string }
  >;
}

function applyStreamEvent(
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

async function runStreamingToolRound(
  client: GoogleGenAI,
  model: string,
  round: number,
  systemInstruction: string,
  input: Interactions.Step[],
  previousInteractionId: string | undefined,
  state: ToolLoopState,
  remainingMs: number
): Promise<ToolRoundResult> {
  const startedAt = Date.now();
  const acc: StreamRoundAccumulator = {
    interactionId: "",
    finalText: "",
    emittedText: false,
    streamError: null,
    pendingCalls: new Map(),
  };

  try {
    const stream = await client.interactions.create(
      {
        model,
        system_instruction: systemInstruction,
        input,
        ...(previousInteractionId
          ? { previous_interaction_id: previousInteractionId }
          : {}),
        tools: GEMINI_TOOL_DECLARATIONS,
        generation_config: {
          thinking_level: resolveThinkingLevel(model, "chat"),
        },
        stream: true,
      },
      { timeout_ms: Math.min(remainingMs, 10000) }
    );

    for await (const event of stream) {
      applyStreamEvent(event, acc, state.callbacks);
      if (acc.streamError) {
        logger.warn("[AI callGeminiWithTools] Stream error event", {
          model,
          round,
          latencyMs: Date.now() - startedAt,
          error: acc.streamError,
        });
        return acc.emittedText ? { kind: "abort" } : { kind: "retry_model" };
      }
    }

    if (acc.pendingCalls.size > 0) {
      const calls: ToolCallRequest[] = Array.from(acc.pendingCalls.values()).map(
        (c) => ({
          id: c.id,
          name: c.name,
          args: parsePendingCallArgs(c.args, c.rawArgs),
        })
      );
      return dispatchCollectedToolCalls(calls, acc.interactionId, state);
    }

    const trimmed = acc.finalText.trim();
    if (!trimmed) {
      return acc.emittedText ? { kind: "abort" } : { kind: "retry_model" };
    }

    return {
      kind: "done",
      reply: trimmed,
      recommendedTours: resolveRecommendedTours(
        trimmed,
        state.flags.calledTourTool,
        state.flags.calledInfoOnlyTool,
        state.collectedTours,
        state.tours
      ),
    };
  } catch (err) {
    const status = extractHttpStatus(err);
    logger.warn(
      "[AI callGeminiWithTools] Stream exception",
      { model, round, status, latencyMs: Date.now() - startedAt },
      err
    );
    if (acc.emittedText || isAuthAbortStatus(status)) return { kind: "abort" };
    return { kind: "retry_model" };
  }
}

async function runUnaryToolRound(
  client: GoogleGenAI,
  model: string,
  round: number,
  systemInstruction: string,
  input: Interactions.Step[],
  previousInteractionId: string | undefined,
  state: ToolLoopState,
  remainingMs: number
): Promise<ToolRoundResult> {
  const startedAt = Date.now();

  try {
    const interaction = await client.interactions.create(
      {
        model,
        system_instruction: systemInstruction,
        input,
        ...(previousInteractionId
          ? { previous_interaction_id: previousInteractionId }
          : {}),
        tools: GEMINI_TOOL_DECLARATIONS,
        generation_config: {
          thinking_level: resolveThinkingLevel(model, "chat"),
        },
      },
      { timeout_ms: Math.min(remainingMs, 10000) }
    );

    const calls: ToolCallRequest[] = (interaction.steps || [])
      .filter(
        (step): step is Interactions.FunctionCallStep =>
          step.type === "function_call"
      )
      .map((step) => ({
        id: step.id,
        name: step.name,
        args: (step.arguments || {}) as Record<string, unknown>,
      }));

    if (calls.length > 0) {
      return dispatchCollectedToolCalls(calls, interaction.id, state);
    }

    const finalText = (interaction.output_text || "").trim();
    if (!finalText) return { kind: "retry_model" };

    return {
      kind: "done",
      reply: finalText,
      recommendedTours: resolveRecommendedTours(
        finalText,
        state.flags.calledTourTool,
        state.flags.calledInfoOnlyTool,
        state.collectedTours,
        state.tours
      ),
    };
  } catch (err) {
    const status = extractHttpStatus(err);
    logger.warn(
      "[AI callGeminiWithTools] Unary exception",
      { model, round, status, latencyMs: Date.now() - startedAt },
      err
    );
    return isAuthAbortStatus(status)
      ? { kind: "abort" }
      : { kind: "retry_model" };
  }
}

export async function callGeminiWithTools(
  systemInstruction: string,
  history: ChatHistoryTurn[],
  userMessage: string,
  tours: AssistantTourContext[],
  currentUser: ClientUserPublic | null,
  callbacks?: AssistantStreamCallbacks
): Promise<{
  reply: string;
  recommendedTours: AssistantTourContext[];
} | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const client = getGenAIClient(apiKey);
  const models = getGeminiModelChain();
  const totalDeadline = Date.now() + 25000;
  const initialSteps = buildInitialSteps(history, userMessage);
  const useStream = Boolean(callbacks?.onDelta);

  for (const model of models) {
    if (totalDeadline - Date.now() <= 1500) break;

    const state: ToolLoopState = {
      tours,
      currentUser,
      collectedTours: new Map<string, AssistantTourContext>(),
      flags: { calledTourTool: false, calledInfoOnlyTool: false },
      callbacks,
    };

    let nextInput: Interactions.Step[] = initialSteps;
    let previousInteractionId: string | undefined;

    for (let round = 0; round < 4; round++) {
      const remaining = totalDeadline - Date.now();
      if (remaining <= 1000) break;

      const outcome = useStream
        ? await runStreamingToolRound(
            client,
            model,
            round,
            systemInstruction,
            nextInput,
            previousInteractionId,
            state,
            remaining
          )
        : await runUnaryToolRound(
            client,
            model,
            round,
            systemInstruction,
            nextInput,
            previousInteractionId,
            state,
            remaining
          );

      if (outcome.kind === "done") {
        return {
          reply: outcome.reply,
          recommendedTours: outcome.recommendedTours,
        };
      }
      if (outcome.kind === "abort") return null;
      if (outcome.kind === "retry_model") break;

      previousInteractionId = outcome.interactionId;
      nextInput = outcome.nextInput;
    }
  }

  return null;
}
