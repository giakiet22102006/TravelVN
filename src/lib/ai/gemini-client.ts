import { GoogleGenAI, type Interactions } from "@google/genai";
import type { ClientUserPublic } from "@/lib/client-auth";
import type {
  AssistantStreamCallbacks,
  AssistantTourContext,
  ChatHistoryTurn,
} from "@/lib/ai/types";
import { logger } from "@/lib/logger";
import {
  buildInitialSteps,
  extractHttpStatus,
  isAuthAbortStatus,
  parseJsonPayload,
  resolveThinkingLevel,
  type ToolLoopState,
} from "./gemini-parsing";
import { runStreamingToolRound, runUnaryToolRound } from "./gemini-stream";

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
