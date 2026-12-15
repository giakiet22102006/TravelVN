import type { AssistantTourContext } from "@/lib/ai";
import type { AssistantPageContext } from "@/lib/ai-tools";

function resolveAssistantDeparture(t: AssistantTourContext) {
  const activeDep =
    (t.nextDepartureId
      ? t.departures?.find((d) => d.id === t.nextDepartureId)
      : undefined) ?? t.departures?.[0];

  const rawAdult = activeDep?.priceNewAdult ?? t.priceNewAdult;
  const fallbackAdult = activeDep?.priceAdult ?? t.priceAdult;
  const unitAdult = rawAdult > 0 ? rawAdult : fallbackAdult;
  const rawChild = activeDep?.priceNewChild ?? t.priceNewChild ?? 0;

  return {
    activeDep,
    unitAdult,
    unitChild: rawChild > 0 ? rawChild : Math.round(unitAdult * 0.7),
    unitBaby: activeDep?.priceNewBaby ?? t.priceNewBaby ?? 0,
  };
}

function resolveQuickAddDepartureInfo(
  t: AssistantTourContext,
  activeDep: NonNullable<AssistantTourContext["departures"]>[number] | undefined
) {
  const fallbackLoc =
    Array.isArray(t.locations) && t.locations[0]
      ? String(t.locations[0])
      : "Hà Nội";
  if (activeDep) {
    return {
      departureId: activeDep.id,
      departureCode: activeDep.code,
      airline: activeDep.airline,
      flightOut: activeDep.flightOut,
      flightBack: activeDep.flightBack,
      singleRoomSurcharge: activeDep.singleRoomSurcharge,
      departureDate: activeDep.departureDate,
      departureLocation:
        activeDep.departureLocation || t.nextDepartureLocation || fallbackLoc,
      stockAdult: Math.max(1, activeDep.stockAdult),
      stockChild: activeDep.stockChild,
      stockBaby: activeDep.stockBaby,
    };
  }
  return {
    departureId: t.nextDepartureId ?? null,
    departureCode: null,
    airline: null,
    flightOut: null,
    flightBack: null,
    singleRoomSurcharge: t.singleRoomSurcharge ?? 0,
    departureDate: t.departureDate ? String(t.departureDate) : null,
    departureLocation: t.nextDepartureLocation || fallbackLoc,
    stockAdult: Math.max(1, t.stockAdult ?? 10),
    stockChild: t.stockChild ?? 5,
    stockBaby: t.stockBaby ?? 5,
  };
}

export function buildQuickAddPayload(t: AssistantTourContext) {
  const { activeDep, unitAdult, unitChild, unitBaby } =
    resolveAssistantDeparture(t);
  const depInfo = resolveQuickAddDepartureInfo(t, activeDep);

  return {
    tourId: t.id,
    slug: t.slug,
    code: t.code,
    name: t.name,
    avatar: t.avatar,
    ...depInfo,
    priceNewAdult: unitAdult,
    priceNewChild: unitChild,
    priceNewBaby: unitBaby,
    quantityAdult: t.quoteAdults ?? 1,
    quantityChild: t.quoteChildren ?? 0,
    quantityBaby: t.quoteBabies ?? 0,
  };
}

export function isCartOrCheckoutRoute(pathname: string): boolean {
  return pathname.startsWith("/cart") || pathname.startsWith("/checkout");
}

export function resolveFabPositionClass(
  minimized: boolean,
  open: boolean,
  shiftFabUp: boolean
): string {
  if (minimized && !open) {
    return shiftFabUp ? "bottom-24 sm:bottom-28 right-0" : "bottom-4 right-0";
  }
  return shiftFabUp
    ? "bottom-24 sm:bottom-28 right-4 sm:right-6"
    : "bottom-4 right-4 sm:bottom-6 sm:right-6";
}

export function buildPageContext(
  pathname: string,
  activeTourSlug: string | undefined
): AssistantPageContext {
  if (activeTourSlug) {
    return {
      pageType: "tour-detail",
      pathname,
      tourSlug: activeTourSlug,
    };
  }
  if (pathname === "/tours") {
    const sp =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    return {
      pageType: "tours-catalog",
      pathname,
      filters: sp
        ? {
            category: sp.get("category") || undefined,
            destination:
              sp.get("destination") || sp.get("keyword") || undefined,
            priceRange: sp.get("priceRange") || undefined,
            dealOnly:
              sp.get("deal") === "true" || sp.get("deal") === "1"
                ? true
                : undefined,
          }
        : undefined,
    };
  }
  if (pathname === "/") {
    return { pageType: "home", pathname };
  }
  if (pathname === "/cart") {
    return { pageType: "cart", pathname };
  }
  return { pageType: "other", pathname };
}

function parseSseFrame(
  rawFrame: string
): { eventName: string; payload: Record<string, unknown> } | null {
  let eventName = "message";
  const dataLines: string[] = [];
  for (const line of rawFrame.split(/\r?\n/)) {
    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }
  if (dataLines.length === 0) return null;
  try {
    return {
      eventName,
      payload: JSON.parse(dataLines.join("\n")) as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}

export async function readSseResponse(
  res: Response,
  onEvent: (eventName: string, payload: Record<string, unknown>) => void
): Promise<boolean> {
  if (!res.body) return false;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedTerminal = false;

  const dispatch = (rawFrame: string) => {
    const parsed = parseSseFrame(rawFrame);
    if (!parsed) return;
    if (parsed.eventName === "done" || parsed.eventName === "error") {
      receivedTerminal = true;
    }
    onEvent(parsed.eventName, parsed.payload);
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";
    for (const frame of frames) {
      if (frame.trim()) dispatch(frame);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) dispatch(buffer);
  return receivedTerminal;
}
