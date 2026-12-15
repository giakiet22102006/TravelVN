import type { GoogleGenAI, Interactions } from "@google/genai";
import type { ToolCallRequest } from "@/lib/ai/types";
import {
  executeSingleToolCall,
  getToolStatusLabel,
  resolveRecommendedTours,
} from "@/lib/ai/tool-dispatcher";
import { GEMINI_TOOL_DECLARATIONS } from "@/lib/ai-tools";
import { logger } from "@/lib/logger";
import {
  applyStreamEvent,
  extractHttpStatus,
  isAuthAbortStatus,
  parsePendingCallArgs,
  resolveThinkingLevel,
  type StreamRoundAccumulator,
  type ToolLoopState,
  type ToolRoundResult,
} from "./gemini-parsing";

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

export async function runStreamingToolRound(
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

export async function runUnaryToolRound(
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
