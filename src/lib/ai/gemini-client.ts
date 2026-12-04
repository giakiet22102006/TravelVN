import type { ClientUserPublic } from "@/lib/client-auth";
import type {
  AssistantTourContext,
  GeminiContent,
  GeminiPart,
} from "@/lib/ai/types";
import {
  executeSingleToolCall,
  resolveRecommendedTours,
} from "@/lib/ai/tool-dispatcher";
import { GEMINI_TOOL_DECLARATIONS } from "@/lib/ai-tools";

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.7-flash",
];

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

function isRetryableStatus(status: number): boolean {
  return status === 404 || status === 429 || status >= 500;
}

async function fetchGeminiJsonOnce<T>(
  model: string,
  apiKey: string,
  prompt: string,
  systemInstruction: string,
  remainingMs: number
): Promise<{ status: "ok"; data: T } | { status: "retry" } | { status: "abort" }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const startedAt = Date.now();

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.25,
        },
      }),
      signal: AbortSignal.timeout(Math.min(remainingMs, 7500)),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.warn("[AI callGeminiJson] HTTP error", {
        model,
        status: res.status,
        latencyMs: Date.now() - startedAt,
        errSnippet: errBody.slice(0, 200),
      });
      return isRetryableStatus(res.status)
        ? { status: "retry" }
        : { status: "abort" };
    }

    const payload = await res.json();
    const text: string | undefined =
      payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return { status: "retry" };

    return { status: "ok", data: JSON.parse(text) as T };
  } catch (err) {
    console.warn("[AI callGeminiJson] Exception", {
      model,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    return { status: "retry" };
  }
}

export async function callGeminiJson<T>(
  prompt: string,
  systemInstruction: string,
  timeoutMs = 12000
): Promise<T | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const models = getGeminiModelChain();
  const deadline = Date.now() + timeoutMs;

  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining <= 800) break;

    const outcome = await fetchGeminiJsonOnce<T>(
      model,
      apiKey,
      prompt,
      systemInstruction,
      remaining
    );
    if (outcome.status === "ok") return outcome.data;
    if (outcome.status === "abort") return null;
  }

  return null;
}

type ToolRoundResult =
  | { kind: "done"; reply: string; recommendedTours: AssistantTourContext[] }
  | { kind: "continue" }
  | { kind: "retry_model" }
  | { kind: "abort" };

async function runSingleToolRound(
  model: string,
  round: number,
  apiKey: string,
  systemInstruction: string,
  contents: GeminiContent[],
  tours: AssistantTourContext[],
  currentUser: ClientUserPublic | null,
  collectedTours: Map<string, AssistantTourContext>,
  flags: { calledTourTool: boolean; calledInfoOnlyTool: boolean },
  remainingMs: number
): Promise<ToolRoundResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const startedAt = Date.now();

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        tools: [{ functionDeclarations: GEMINI_TOOL_DECLARATIONS }],
        toolConfig: { functionCallingConfig: { mode: "AUTO" } },
        generationConfig: { temperature: 0.25, maxOutputTokens: 1200 },
      }),
      signal: AbortSignal.timeout(Math.min(remainingMs, 12000)),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.warn("[AI callGeminiWithTools] HTTP error", {
        model,
        round,
        status: res.status,
        latencyMs: Date.now() - startedAt,
        errSnippet: errBody.slice(0, 240),
      });
      return isRetryableStatus(res.status)
        ? { kind: "retry_model" }
        : { kind: "abort" };
    }

    const payload = await res.json();
    const candidateContent = payload?.candidates?.[0]?.content as
      | GeminiContent
      | undefined;
    const parts: GeminiPart[] = Array.isArray(candidateContent?.parts)
      ? candidateContent.parts
      : [];

    const functionCalls = parts.filter((p) => Boolean(p.functionCall?.name));
    if (functionCalls.length === 0) {
      const finalText = parts
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (!finalText) return { kind: "retry_model" };

      return {
        kind: "done",
        reply: finalText,
        recommendedTours: resolveRecommendedTours(
          finalText,
          flags.calledTourTool,
          flags.calledInfoOnlyTool,
          collectedTours,
          tours
        ),
      };
    }

    contents.push({ role: "model", parts });
    const outcomes = await Promise.all(
      functionCalls.map((part) =>
        executeSingleToolCall(part, tours, currentUser, collectedTours)
      )
    );
    for (const outcome of outcomes) {
      if (outcome.isTourTool) flags.calledTourTool = true;
      if (outcome.isInfoTool) flags.calledInfoOnlyTool = true;
    }
    contents.push({ role: "user", parts: outcomes.map((o) => o.part) });
    return { kind: "continue" };
  } catch (err) {
    console.warn("[AI callGeminiWithTools] Exception", {
      model,
      round,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    return { kind: "retry_model" };
  }
}

export async function callGeminiWithTools(
  systemInstruction: string,
  initialContents: GeminiContent[],
  tours: AssistantTourContext[],
  currentUser: ClientUserPublic | null
): Promise<{
  reply: string;
  recommendedTours: AssistantTourContext[];
} | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const models = getGeminiModelChain();
  const totalDeadline = Date.now() + 25000;

  for (const model of models) {
    if (totalDeadline - Date.now() <= 1500) break;

    const contents: GeminiContent[] = [...initialContents];
    const collectedTours = new Map<string, AssistantTourContext>();
    const flags = { calledTourTool: false, calledInfoOnlyTool: false };

    for (let round = 0; round < 4; round++) {
      const remaining = totalDeadline - Date.now();
      if (remaining <= 1000) break;

      const outcome = await runSingleToolRound(
        model,
        round,
        apiKey,
        systemInstruction,
        contents,
        tours,
        currentUser,
        collectedTours,
        flags,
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
    }
  }

  return null;
}
