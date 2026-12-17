import { NextRequest, NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { getCurrentUser } from "@/lib/client-auth";
import { askTravelAssistant, type AssistantTourContext } from "@/lib/ai";
import type { AssistantPageContext } from "@/lib/ai-tools";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { parseJsonObject } from "@/lib/request-json";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function sanitizePageContext(raw: unknown): AssistantPageContext | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const pathname = typeof r.pathname === "string" ? r.pathname.slice(0, 200) : "/";
  const allowedTypes = new Set(["home", "tours-catalog", "tour-detail", "cart", "other"]);
  const pageType =
    typeof r.pageType === "string" && allowedTypes.has(r.pageType)
      ? (r.pageType as AssistantPageContext["pageType"])
      : "other";

  const filtersRaw =
    r.filters && typeof r.filters === "object" ? (r.filters as Record<string, unknown>) : undefined;

  return {
    pageType,
    pathname,
    tourSlug:
      typeof r.tourSlug === "string" && r.tourSlug.trim()
        ? r.tourSlug.trim().slice(0, 180)
        : undefined,
    tourCode:
      typeof r.tourCode === "string" && r.tourCode.trim()
        ? r.tourCode.trim().slice(0, 40)
        : undefined,
    filters: filtersRaw
      ? {
          category:
            typeof filtersRaw.category === "string" ? filtersRaw.category.slice(0, 80) : undefined,
          destination:
            typeof filtersRaw.destination === "string"
              ? filtersRaw.destination.slice(0, 80)
              : undefined,
          priceRange:
            typeof filtersRaw.priceRange === "string"
              ? filtersRaw.priceRange.slice(0, 40)
              : undefined,
          dealOnly: typeof filtersRaw.dealOnly === "boolean" ? filtersRaw.dealOnly : undefined,
        }
      : undefined,
  };
}

async function loadActiveToursWithDepartures(): Promise<AssistantTourContext[]> {
  const rows = await prisma.tour.findMany({
    where: {
      deleted: false,
      status: RecordStatus.ACTIVE,
      category: { deleted: false, status: RecordStatus.ACTIVE },
    },
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    take: 60,
    select: {
      id: true,
      code: true,
      name: true,
      slug: true,
      avatar: true,
      priceAdult: true,
      priceNewAdult: true,
      priceNewChild: true,
      priceNewBaby: true,
      stockAdult: true,
      stockChild: true,
      stockBaby: true,
      locations: true,
      time: true,
      vehicle: true,
      departureDate: true,
      ratingAvg: true,
      reviewCount: true,
      durationDays: true,
      hotelStar: true,
      singleRoomSurcharge: true,
      tags: true,
      category: {
        select: { id: true, name: true, slug: true },
      },
      departures: {
        where: { status: RecordStatus.ACTIVE },
        orderBy: [{ departureDate: "asc" }],
        select: {
          id: true,
          tourId: true,
          code: true,
          departureDate: true,
          returnDate: true,
          departureLocation: true,
          airline: true,
          flightOut: true,
          flightBack: true,
          hotelStar: true,
          priceAdult: true,
          priceChild: true,
          priceBaby: true,
          priceNewAdult: true,
          priceNewChild: true,
          priceNewBaby: true,
          singleRoomSurcharge: true,
          stockAdult: true,
          stockChild: true,
          stockBaby: true,
        },
      },
    },
  });

  return rows.map((t) => ({
    ...t,
    departureDate: t.departureDate ? t.departureDate.toISOString() : null,
    departures: t.departures.map((d) => ({
      ...d,
      departureDate: d.departureDate.toISOString(),
      returnDate: d.returnDate ? d.returnDate.toISOString() : null,
    })),
  }));
}

const getCachedActiveToursWithDepartures = unstable_cache(
  loadActiveToursWithDepartures,
  ["ai-chat-active-tours"],
  { revalidate: 60, tags: [CACHE_TAGS.clientTours] }
);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`ai-chat:${ip}`, 15, 60 * 1000);
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn gửi tin nhắn quá nhanh, vui lòng đợi một lát rồi thử lại."
      );
    }

    const parsed = await parseJsonObject(req);
    if (!parsed.ok) return parsed.response;
    const { body } = parsed;
    const message = String(body.message || "").trim();
    const rawHistory: unknown[] = Array.isArray(body.history) ? body.history : [];
    const pageContext = sanitizePageContext(body.pageContext);

    if (!message || message.length > 500) {
      return NextResponse.json(
        { message: "Câu hỏi cần có độ dài từ 1 đến 500 ký tự" },
        { status: 400 }
      );
    }

    const history = rawHistory
      .filter((item: unknown): item is { role: "user" | "assistant"; content: string } => {
        if (item === null || typeof item !== "object") return false;
        const record = item as Record<string, unknown>;
        return (
          (record.role === "user" || record.role === "assistant") &&
          typeof record.content === "string"
        );
      })
      .slice(-12)
      .map((item: { role: "user" | "assistant"; content: string }) => ({
        role: item.role,
        content: item.content.slice(0, 1000),
      }));

    const wantsStream =
      body.stream === true || Boolean(req.headers.get("accept")?.includes("text/event-stream"));

    const [tours, currentUser] = await Promise.all([
      getCachedActiveToursWithDepartures(),
      getCurrentUser(),
    ]);

    if (!wantsStream) {
      const response = await askTravelAssistant(message, history, tours, {
        pageContext,
        currentUser,
      });
      return NextResponse.json(response);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let closed = false;
        const send = (event: string, data: unknown) => {
          if (closed) return;
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          } catch {
            closed = true;
          }
        };

        try {
          const response = await askTravelAssistant(message, history, tours, {
            pageContext,
            currentUser,
            stream: {
              onDelta: (text) => send("delta", { text }),
              onStatus: (label) => send("status", { label }),
            },
          });
          send("done", response);
        } catch (err) {
          logger.error("POST /api/client/ai/chat stream error:", err);
          send("error", {
            message: "Trợ lý AI đang bận, vui lòng thử lại sau ít giây.",
          });
        } finally {
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // Stream already closed by client disconnect.
            }
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    logger.error("POST /api/client/ai/chat error:", error);
    return NextResponse.json(
      { message: "Trợ lý AI đang bận, vui lòng thử lại sau ít giây." },
      { status: 500 }
    );
  }
}
