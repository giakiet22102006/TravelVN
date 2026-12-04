"use client";

import { useEffect, useState } from "react";
import type { SavedTravelerItem } from "@/types/ota";

async function parsePaidOrderCount(
  result: PromiseSettledResult<Response>
): Promise<number> {
  if (result.status !== "fulfilled" || !result.value.ok) return 0;
  try {
    const data = (await result.value.json()) as { paidOrderCount?: unknown };
    if (
      typeof data.paidOrderCount === "number" &&
      Number.isFinite(data.paidOrderCount)
    ) {
      return Math.max(0, Math.floor(data.paidOrderCount));
    }
    return 0;
  } catch {
    return 0;
  }
}

async function parseSavedTravelers(
  result: PromiseSettledResult<Response>
): Promise<SavedTravelerItem[]> {
  if (result.status !== "fulfilled" || !result.value.ok) return [];
  try {
    const data = (await result.value.json()) as { travelers?: unknown };
    return Array.isArray(data.travelers)
      ? (data.travelers as SavedTravelerItem[])
      : [];
  } catch {
    return [];
  }
}

export function useMemberCheckoutMeta(userId: string | undefined) {
  const [paidOrderCount, setPaidOrderCount] = useState(0);
  const [loyaltyLoaded, setLoyaltyLoaded] = useState(() => !userId);
  const [savedTravelers, setSavedTravelers] = useState<SavedTravelerItem[]>([]);

  useEffect(() => {
    if (!userId) {
      setPaidOrderCount(0);
      setLoyaltyLoaded(true);
      setSavedTravelers([]);
      return;
    }

    let cancelled = false;
    setLoyaltyLoaded(false);

    async function loadMemberCheckoutMeta() {
      const [loyaltyRes, travelersRes] = await Promise.allSettled([
        fetch("/api/client/account/loyalty", { cache: "no-store" }),
        fetch("/api/client/account/travelers", { cache: "no-store" }),
      ]);

      if (cancelled) return;

      const [nextPaidCount, nextTravelers] = await Promise.all([
        parsePaidOrderCount(loyaltyRes),
        parseSavedTravelers(travelersRes),
      ]);

      if (cancelled) return;

      setPaidOrderCount(nextPaidCount);
      setSavedTravelers(nextTravelers);
      setLoyaltyLoaded(true);
    }

    void loadMemberCheckoutMeta();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return {
    paidOrderCount,
    loyaltyLoaded,
    savedTravelers,
  };
}
