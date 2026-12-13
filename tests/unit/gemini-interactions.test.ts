import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssistantTourContext } from "@/lib/ai/types";

const createInteractionMock = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn(function MockGoogleGenAI() {
    return {
      interactions: {
        create: createInteractionMock,
      },
    };
  }),
}));

import { callGeminiJson, callGeminiWithTools } from "@/lib/ai/gemini-client";
import { GEMINI_TOOL_DECLARATIONS } from "@/lib/ai-tools/declarations";

const SAMPLE_TOURS: AssistantTourContext[] = [
  {
    id: "t-pq",
    code: "TOUR00001",
    name: "Tour Biển Đảo Phú Quốc 4N3Đ",
    slug: "phu-quoc-4n3d",
    avatar: null,
    time: "4 ngày 3 đêm",
    vehicle: "Máy bay",
    departureDate: "2026-07-15T00:00:00.000Z",
    priceAdult: 5_500_000,
    priceNewAdult: 4_500_000,
    priceNewChild: 2_500_000,
    priceNewBaby: 500_000,
    stockAdult: 10,
    locations: ["Hồ Chí Minh"],
    category: { id: "cat-1", name: "Tour Biển Đảo", slug: "tour-bien-dao" },
    ratingAvg: 4.9,
    reviewCount: 12,
  },
];

async function* mockSseStream(events: unknown[]) {
  for (const event of events) {
    yield event;
  }
}

describe("Gemini Interactions API client (@google/genai)", () => {
  const prevApiKey = process.env.GEMINI_API_KEY;
  const prevModel = process.env.GEMINI_MODEL;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-gemini-key-123";
    delete process.env.GEMINI_MODEL;
    createInteractionMock.mockReset();
  });

  afterEach(() => {
    if (prevApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevApiKey;
    if (prevModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = prevModel;
  });

  it("declares all tools in Interactions API JSON Schema format", () => {
    expect(GEMINI_TOOL_DECLARATIONS.length).toBeGreaterThanOrEqual(6);
    for (const tool of GEMINI_TOOL_DECLARATIONS) {
      expect(tool.type).toBe("function");
      if (tool.type === "function") {
        expect(tool.parameters?.type).toBe("object");
      }
    }
  });

  it("callGeminiJson uses gemini-3.5-flash-lite first and falls back to gemini-4-hydrogen on timeout", async () => {
    createInteractionMock
      .mockRejectedValueOnce(Object.assign(new Error("timeout"), { status: 504 }))
      .mockResolvedValueOnce({
        id: "int-json-2",
        output_text: '{"allowed":true,"sentiment":"POSITIVE"}',
      });

    const result = await callGeminiJson<{ allowed: boolean; sentiment: string }>(
      "Tour rất tuyệt vời",
      "Moderate review",
      10000,
      { type: "object", properties: { allowed: { type: "boolean" } } }
    );

    expect(result).toEqual({ allowed: true, sentiment: "POSITIVE" });
    expect(createInteractionMock).toHaveBeenCalledTimes(2);
    expect(createInteractionMock.mock.calls[0][0]).toMatchObject({
      model: "gemini-3.5-flash-lite",
      store: false,
      generation_config: { thinking_level: "minimal" },
    });
    expect(createInteractionMock.mock.calls[1][0]).toMatchObject({
      model: "gemini-4-hydrogen",
      store: false,
      generation_config: { thinking_level: "low" },
    });
  });

  it("callGeminiJson aborts immediately on 401 unauthorized without retrying fallback models", async () => {
    createInteractionMock.mockRejectedValueOnce(
      Object.assign(new Error("Unauthorized"), { status: 401 })
    );

    const result = await callGeminiJson("hello", "sys");
    expect(result).toBeNull();
    expect(createInteractionMock).toHaveBeenCalledTimes(1);
  });

  it("callGeminiWithTools executes unary function calling loop with previous_interaction_id", async () => {
    createInteractionMock
      .mockResolvedValueOnce({
        id: "int-round-0",
        steps: [
          {
            type: "function_call",
            id: "call-1",
            name: "search_tours",
            arguments: { themeTag: "bien", maxPriceVND: 5_000_000 },
          },
        ],
        output_text: null,
      })
      .mockResolvedValueOnce({
        id: "int-round-1",
        steps: [
          {
            type: "model_output",
            content: [
              {
                type: "text",
                text: "Gợi ý cho bạn **TOUR00001** Tour Biển Đảo Phú Quốc 4N3Đ giá 4.500.000đ!",
              },
            ],
          },
        ],
        output_text:
          "Gợi ý cho bạn **TOUR00001** Tour Biển Đảo Phú Quốc 4N3Đ giá 4.500.000đ!",
      });

    const res = await callGeminiWithTools(
      "System prompt",
      [],
      "Tìm tour biển dưới 5 triệu",
      SAMPLE_TOURS,
      null
    );

    expect(res?.reply).toContain("TOUR00001");
    expect(res?.recommendedTours.map((t) => t.code)).toEqual(["TOUR00001"]);
    expect(createInteractionMock).toHaveBeenCalledTimes(2);
    expect(createInteractionMock.mock.calls[1][0]).toMatchObject({
      previous_interaction_id: "int-round-0",
      input: [
        expect.objectContaining({
          type: "function_result",
          call_id: "call-1",
          name: "search_tours",
        }),
      ],
    });
  });

  it("callGeminiWithTools streams status & text deltas across tool-call rounds", async () => {
    createInteractionMock
      .mockResolvedValueOnce(
        mockSseStream([
          { event_type: "interaction.created", interaction: { id: "int-s-0" } },
          {
            event_type: "step.start",
            index: 0,
            step: {
              type: "function_call",
              id: "fc-99",
              name: "search_tours",
              arguments: { keyword: "Phú Quốc" },
            },
          },
        ])
      )
      .mockResolvedValueOnce(
        mockSseStream([
          { event_type: "interaction.created", interaction: { id: "int-s-1" } },
          {
            event_type: "step.delta",
            index: 0,
            delta: { type: "text", text: "Có tour " },
          },
          {
            event_type: "step.delta",
            index: 0,
            delta: { type: "text", text: "TOUR00001 Phú Quốc rất đẹp!" },
          },
        ])
      );

    const deltas: string[] = [];
    const statuses: string[] = [];

    const res = await callGeminiWithTools(
      "System prompt",
      [],
      "Tour Phú Quốc",
      SAMPLE_TOURS,
      null,
      {
        onDelta: (text) => deltas.push(text),
        onStatus: (label) => statuses.push(label),
      }
    );

    expect(statuses).toEqual(["Đang tìm tour phù hợp trong hệ thống..."]);
    expect(deltas).toEqual(["Có tour ", "TOUR00001 Phú Quốc rất đẹp!"]);
    expect(res?.reply).toBe("Có tour TOUR00001 Phú Quốc rất đẹp!");
    expect(res?.recommendedTours.map((t) => t.code)).toEqual(["TOUR00001"]);
  });
});
