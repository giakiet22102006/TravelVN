/**
 * Pure domain logic & safe browser storage helpers for the VN.TRAVEL member splash curtain.
 *
 * Architectural note:
 * Keeping timing, eligibility, and cooldown checks as pure functions makes them trivial to
 * unit-test under Vitest (Node env) without needing JSDOM, while ensuring a Single Source of
 * Truth shared across login triggers and the splash host.
 */

export const SPLASH_COOLDOWN_MS = 30 * 60 * 1000;
export const SPLASH_SHOW_MS = 2300;
export const SPLASH_REDUCED_SHOW_MS = 650;
export const SPLASH_LEAVE_MS = 680;
export const SPLASH_REDUCED_LEAVE_MS = 180;
export const SPLASH_BACKDROP_IMAGE = "/images/splash-halong-mist.webp";

const SPLASH_LAST_PREFIX = "travelvn_splash_last:";
const SPLASH_PENDING_KEY = "travelvn_splash_pending";

const AUTH_TRANSITION_EXCLUDED_PREFIXES = ["/login", "/register", "/forgot-password"];
const MEMBER_WORKSPACE_PREFIXES = ["/account"];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Returns true if the member splash has never been shown for this user,
 * if the stored timestamp is unreadable, or if the 30-minute cooldown has elapsed.
 */
export function isSplashDue(lastShownRaw: string | null, now: number): boolean {
  const parsed = Number(lastShownRaw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return true;
  }
  return now - parsed >= SPLASH_COOLDOWN_MS;
}

/**
 * Extracts a friendly Vietnamese given name from a full name.
 * Example: "Nguyễn Minh Anh" -> "Anh", "Trần Quốc Bảo" -> "Bảo", "" -> "bạn".
 */
export function getGivenName(fullName: string | null | undefined): string {
  const normalized = (fullName ?? "").trim().replace(/\s+/g, " ");
  if (!normalized) {
    return "bạn";
  }
  const parts = normalized.split(" ");
  return parts[parts.length - 1] || "bạn";
}

/**
 * Returns true on routes where an auth form is actively shown (we defer the splash
 * until navigation completes to the destination page).
 */
export function isAuthFormRoute(pathname: string): boolean {
  const normalized = pathname.trim() || "/";
  return AUTH_TRANSITION_EXCLUDED_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

/**
 * Member routes where returning after the 30-minute cooldown can also greet the signed-in user.
 * Public storefront routes (`/`, `/tours`, `/news`, ...) are intentionally excluded so guests
 * and search crawlers never experience splash latency or LCP regression.
 */
export function isMemberSplashRoute(pathname: string): boolean {
  const normalized = pathname.trim() || "/";
  return MEMBER_WORKSPACE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export interface AutoSplashInput {
  userId: string | null;
  pathname: string;
  hasPendingAuthTrigger: boolean;
  lastShownRaw: string | null;
  now: number;
}

/**
 * Single decision gate for whether the member splash opens automatically.
 * Always enabled on sign-in (pending auth trigger) and on returning to member routes
 * after the 30-minute cooldown; never blocks guests on public storefront pages.
 */
export function shouldAutoShowSplash(input: AutoSplashInput): boolean {
  if (!input.userId) {
    return false;
  }
  if (input.hasPendingAuthTrigger) {
    return true;
  }
  if (isAuthFormRoute(input.pathname)) {
    return false;
  }
  return isMemberSplashRoute(input.pathname) && isSplashDue(input.lastShownRaw, input.now);
}

function getLocalStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function getSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readLastSplashAt(
  userId: string,
  storage: StorageLike | null = getLocalStorage()
): string | null {
  if (!storage || !userId) return null;
  try {
    return storage.getItem(`${SPLASH_LAST_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

export function writeLastSplashAt(
  userId: string,
  timestampMs: number,
  storage: StorageLike | null = getLocalStorage()
): void {
  if (!storage || !userId) return;
  try {
    storage.setItem(`${SPLASH_LAST_PREFIX}${userId}`, String(timestampMs));
  } catch {
    // Storage unavailable; splash will safely re-evaluate on next visit.
  }
}

let backdropPreloadPromise: Promise<void> | null = null;

/**
 * Warms both HTTP cache and the browser's decoded bitmap cache for the Ha Long Bay
 * backdrop while the user is still filling out `/login` or `/register`, eliminating
 * frame-0 decode stalls when the splash curtain mounts.
 */
export function preloadSplashBackdrop(): Promise<void> {
  if (typeof window === "undefined" || typeof window.Image !== "function") {
    return Promise.resolve();
  }
  if (backdropPreloadPromise) {
    return backdropPreloadPromise;
  }

  backdropPreloadPromise = new Promise<void>((resolve) => {
    const preloadImg = new window.Image();
    preloadImg.decoding = "async";
    preloadImg.src = SPLASH_BACKDROP_IMAGE;

    if (typeof preloadImg.decode === "function") {
      preloadImg
        .decode()
        .then(() => resolve())
        .catch(() => resolve());
      return;
    }

    if (preloadImg.complete) {
      resolve();
      return;
    }
    preloadImg.onload = () => resolve();
    preloadImg.onerror = () => resolve();
  });

  return backdropPreloadPromise;
}

/**
 * Marks a one-shot auth transition (login / register / OAuth) so the splash opens
 * automatically immediately upon sign-in (covering the route transition cleanly).
 */
export function markSplashPending(storage: StorageLike | null = getSessionStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(SPLASH_PENDING_KEY, "1");
    void preloadSplashBackdrop();
  } catch {
    // Ignore when sessionStorage is restricted.
  }
}

export function hasSplashPending(storage: StorageLike | null = getSessionStorage()): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(SPLASH_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

export function consumeSplashPending(storage: StorageLike | null = getSessionStorage()): boolean {
  if (!storage) return false;
  try {
    const pending = storage.getItem(SPLASH_PENDING_KEY) === "1";
    if (pending) {
      storage.removeItem(SPLASH_PENDING_KEY);
    }
    return pending;
  } catch {
    return false;
  }
}
