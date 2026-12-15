"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import {
  SPLASH_LEAVE_MS,
  SPLASH_REDUCED_LEAVE_MS,
  SPLASH_REDUCED_SHOW_MS,
  SPLASH_SHOW_MS,
  consumeSplashPending,
  hasSplashPending,
  readLastSplashAt,
  shouldAutoShowSplash,
  writeLastSplashAt,
} from "@/lib/client-splash";

export type SplashPhase = "shown" | "leaving" | "gone";

interface UseClientSplashOptions {
  userId: string | null;
  pathname: string;
}

export interface UseClientSplashResult {
  phase: SplashPhase;
  leave: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Manages the lifecycle of the member splash curtain (`shown` -> `leaving` -> `gone`)
 * entirely on the client so SSR HTML never diverges from initial hydration.
 * Uses layout effect so the curtain activates before the first paint after sign-in,
 * preventing any flash of the underlying page during the auth redirect.
 */
export function useClientSplash({
  userId,
  pathname,
}: UseClientSplashOptions): UseClientSplashResult {
  const [phase, setPhase] = useState<SplashPhase>("gone");

  const leave = useCallback(() => {
    setPhase((current) => (current === "shown" ? "leaving" : current));
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!userId) {
      setPhase("gone");
      return;
    }

    const now = Date.now();
    const pending = hasSplashPending();
    const lastShownRaw = readLastSplashAt(userId);
    const shouldShow = shouldAutoShowSplash({
      userId,
      pathname,
      hasPendingAuthTrigger: pending,
      lastShownRaw,
      now,
    });

    if (!shouldShow) {
      return;
    }

    if (pending) {
      consumeSplashPending();
    }
    writeLastSplashAt(userId, now);
    setPhase("shown");
  }, [userId, pathname]);

  useEffect(() => {
    if (phase === "gone") return;

    const reduced = prefersReducedMotion();
    const delayMs =
      phase === "leaving"
        ? reduced
          ? SPLASH_REDUCED_LEAVE_MS
          : SPLASH_LEAVE_MS
        : reduced
          ? SPLASH_REDUCED_SHOW_MS
          : SPLASH_SHOW_MS;

    const timer = window.setTimeout(() => {
      setPhase((current) => {
        if (current === "shown") return "leaving";
        if (current === "leaving") return "gone";
        return current;
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [phase]);

  return {
    phase,
    leave,
  };
}
