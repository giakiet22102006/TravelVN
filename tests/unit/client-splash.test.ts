import { describe, expect, it } from "vitest";
import {
  SPLASH_COOLDOWN_MS,
  consumeSplashPending,
  getGivenName,
  hasSplashPending,
  isAuthFormRoute,
  isMemberSplashRoute,
  isSplashDue,
  markSplashPending,
  readLastSplashAt,
  shouldAutoShowSplash,
  writeLastSplashAt,
  type StorageLike,
} from "@/lib/client-splash";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("client-splash domain logic", () => {
  it("evaluates 30-minute cooldown boundaries accurately", () => {
    const now = 1_700_000_000_000;
    expect(isSplashDue(null, now)).toBe(true);
    expect(isSplashDue("", now)).toBe(true);
    expect(isSplashDue("not-a-timestamp", now)).toBe(true);
    expect(isSplashDue("0", now)).toBe(true);
    expect(isSplashDue("-100", now)).toBe(true);

    // Still within cooldown window
    expect(isSplashDue(String(now - SPLASH_COOLDOWN_MS + 1), now)).toBe(false);
    // Exactly at or beyond cooldown window
    expect(isSplashDue(String(now - SPLASH_COOLDOWN_MS), now)).toBe(true);
    expect(isSplashDue(String(now - SPLASH_COOLDOWN_MS - 60_000), now)).toBe(true);
  });

  it("extracts Vietnamese given names cleanly with safe fallback", () => {
    expect(getGivenName("Nguyễn Minh Anh")).toBe("Anh");
    expect(getGivenName("  Trần   Quốc   Bảo  ")).toBe("Bảo");
    expect(getGivenName("Hậu")).toBe("Hậu");
    expect(getGivenName("")).toBe("bạn");
    expect(getGivenName("   ")).toBe("bạn");
    expect(getGivenName(null)).toBe("bạn");
    expect(getGivenName(undefined)).toBe("bạn");
  });

  it("classifies auth routes and member workspace routes strictly", () => {
    expect(isAuthFormRoute("/login")).toBe(true);
    expect(isAuthFormRoute("/register")).toBe(true);
    expect(isAuthFormRoute("/forgot-password")).toBe(true);
    expect(isAuthFormRoute("/account")).toBe(false);
    expect(isAuthFormRoute("/")).toBe(false);

    expect(isMemberSplashRoute("/account")).toBe(true);
    expect(isMemberSplashRoute("/account/orders")).toBe(true);
    expect(isMemberSplashRoute("/account/wishlist")).toBe(true);
    expect(isMemberSplashRoute("/")).toBe(false);
    expect(isMemberSplashRoute("/tours/da-nang")).toBe(false);
    expect(isMemberSplashRoute("/accountability")).toBe(false);
  });

  it("enforces Option A gate: always shows on sign-in, never blocks guests on public routes", () => {
    const now = 1_700_000_000_000;

    // Guest visitor on homepage -> never auto-shows
    expect(
      shouldAutoShowSplash({
        userId: null,
        pathname: "/",
        hasPendingAuthTrigger: true,
        lastShownRaw: null,
        now,
      })
    ).toBe(false);

    // Signed-in user browsing public storefront without fresh login -> never auto-shows
    expect(
      shouldAutoShowSplash({
        userId: "user-1",
        pathname: "/",
        hasPendingAuthTrigger: false,
        lastShownRaw: null,
        now,
      })
    ).toBe(false);

    // Fresh sign-in on /login opens splash immediately to cover the route transition cleanly
    expect(
      shouldAutoShowSplash({
        userId: "user-1",
        pathname: "/login",
        hasPendingAuthTrigger: true,
        lastShownRaw: null,
        now,
      })
    ).toBe(true);

    // Already signed-in user visiting /login without a fresh auth trigger -> never auto-shows
    expect(
      shouldAutoShowSplash({
        userId: "user-1",
        pathname: "/login",
        hasPendingAuthTrigger: false,
        lastShownRaw: null,
        now,
      })
    ).toBe(false);

    // Fresh login landing on destination -> always shows by default
    expect(
      shouldAutoShowSplash({
        userId: "user-1",
        pathname: "/account/orders",
        hasPendingAuthTrigger: true,
        lastShownRaw: String(now - 5_000),
        now,
      })
    ).toBe(true);

    // Returning to /account after cooldown -> shows
    expect(
      shouldAutoShowSplash({
        userId: "user-1",
        pathname: "/account",
        hasPendingAuthTrigger: false,
        lastShownRaw: String(now - SPLASH_COOLDOWN_MS - 1_000),
        now,
      })
    ).toBe(true);

    // Returning to /account within cooldown -> skipped
    expect(
      shouldAutoShowSplash({
        userId: "user-1",
        pathname: "/account",
        hasPendingAuthTrigger: false,
        lastShownRaw: String(now - 60_000),
        now,
      })
    ).toBe(false);
  });

  it("persists per-user timestamps and one-shot pending login trigger", () => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();

    expect(readLastSplashAt("u1", local)).toBeNull();
    writeLastSplashAt("u1", 123456, local);
    expect(readLastSplashAt("u1", local)).toBe("123456");
    expect(readLastSplashAt("u2", local)).toBeNull();

    expect(hasSplashPending(session)).toBe(false);
    markSplashPending(session);
    expect(hasSplashPending(session)).toBe(true);
    expect(consumeSplashPending(session)).toBe(true);
    expect(consumeSplashPending(session)).toBe(false);
  });
});
