import { NextRequest, NextResponse } from "next/server";
import { logger } from "./logger";

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
  remaining: number;
}

const MAX_STORE_SIZE = 5000;
const CLEANUP_INTERVAL_MS = 60_000;
const UPSTASH_TIMEOUT_MS = 2000;
const UPSTASH_KEY_PREFIX = "travelvn:rl:";

const globalStore = globalThis as unknown as {
  __travelvnRateLimitStore?: Map<string, BucketEntry>;
  __travelvnRateLimitLastCleanup?: number;
};

function getStore(): Map<string, BucketEntry> {
  if (!globalStore.__travelvnRateLimitStore) {
    globalStore.__travelvnRateLimitStore = new Map();
  }
  return globalStore.__travelvnRateLimitStore;
}

function cleanupExpired(now: number) {
  const store = getStore();
  const lastCleanup = globalStore.__travelvnRateLimitLastCleanup ?? 0;
  if (now - lastCleanup < CLEANUP_INTERVAL_MS && store.size < MAX_STORE_SIZE) {
    return;
  }
  globalStore.__travelvnRateLimitLastCleanup = now;

  for (const [key, entry] of store.entries()) {
    if (entry.expiresAt <= now) {
      store.delete(key);
    }
  }

  // Bound memory in high-cardinality abuse bursts
  if (store.size > MAX_STORE_SIZE) {
    const excess = store.size - MAX_STORE_SIZE;
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

function expandIpv6Groups(raw: string): number[] | null {
  const lower = raw.toLowerCase();
  if (lower.includes(".")) {
    // Handle IPv4-embedded IPv6 such as ::ffff:192.0.2.128
    const lastColon = lower.lastIndexOf(":");
    const v4Part = lower.slice(lastColon + 1);
    const octets = v4Part.split(".").map((n) => Number(n));
    if (
      octets.length !== 4 ||
      octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
    ) {
      return null;
    }
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    return expandIpv6Groups(`${lower.slice(0, lastColon + 1)}${hi}:${lo}`);
  }

  const parts = lower.split("::");
  if (parts.length > 2) return null;

  const left = parts[0] ? parts[0].split(":") : [];
  const right = parts[1] ? parts[1].split(":") : [];
  const missing = 8 - (left.length + right.length);
  if ((parts.length === 1 && missing !== 0) || missing < 0) {
    return null;
  }

  const full =
    parts.length === 2
      ? [...left, ...Array<string>(missing).fill("0"), ...right]
      : left;
  if (full.length !== 8) return null;

  const groups: number[] = [];
  for (const hex of full) {
    if (!/^[0-9a-f]{1,4}$/.test(hex)) return null;
    groups.push(parseInt(hex, 16));
  }
  return groups;
}

function formatNormalizedIpv6(groups: number[]): string {
  const firstFiveZero = groups.slice(0, 5).every((g) => g === 0);

  // IPv4-mapped IPv6 (::ffff:a.b.c.d) -> return plain IPv4
  if (firstFiveZero && groups[5] === 0xffff) {
    return `${groups[6] >> 8}.${groups[6] & 0xff}.${groups[7] >> 8}.${groups[7] & 0xff}`;
  }

  // Loopback ::1
  if (firstFiveZero && groups[5] === 0 && groups[6] === 0 && groups[7] === 1) {
    return "::1";
  }

  const prefix64 = groups
    .slice(0, 4)
    .map((g) => g.toString(16))
    .join(":");
  return `${prefix64}::/64`;
}

/**
 * Normalizes client IPs so IPv6 hosts in the same /64 allocation share one rate-limit bucket,
 * preventing trivial per-request IPv6 suffix rotation bypasses.
 */
export function normalizeClientIp(rawIp: string | null | undefined): string {
  let cleaned = (rawIp || "").trim();
  if (!cleaned) return "unknown";

  // Strip surrounding brackets [ipv6]:port
  if (cleaned.startsWith("[")) {
    const endBracket = cleaned.indexOf("]");
    if (endBracket > 1) {
      cleaned = cleaned.slice(1, endBracket);
    }
  }

  // Strip zone index if present (e.g. fe80::1%eth0)
  const zoneIdx = cleaned.indexOf("%");
  if (zoneIdx !== -1) {
    cleaned = cleaned.slice(0, zoneIdx);
  }

  // Handle IPv4 with optional port (1.2.3.4:5678)
  const ipv4Match = cleaned.match(
    /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})(?::\d+)?$/
  );
  if (ipv4Match) {
    return ipv4Match[1];
  }

  if (cleaned.includes(":")) {
    const groups = expandIpv6Groups(cleaned);
    return groups ? formatNormalizedIpv6(groups) : cleaned.toLowerCase();
  }

  return cleaned.toLowerCase();
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return normalizeClientIp(first);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return normalizeClientIp(realIp);
  return "unknown";
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  cleanupExpired(now);

  const store = getStore();
  const windowStart = now - windowMs;
  const existing = store.get(key);
  const recent = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    store.set(key, {
      timestamps: recent,
      expiresAt: oldest + windowMs,
    });
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  recent.push(now);
  store.set(key, {
    timestamps: recent,
    expiresAt: now + windowMs,
  });

  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, limit - recent.length),
  };
}

/**
 * Distributed rate limiter backed by Upstash Redis REST pipeline:
 *   INCR <key> -> PEXPIRE <key> <windowMs> NX -> PTTL <key>
 * Falls back gracefully to the bounded local in-memory sliding window when
 * Upstash is unconfigured or unreachable within 2000ms.
 */
export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const restUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const restToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!restUrl || !restToken) {
    return checkRateLimit(key, limit, windowMs);
  }

  const fullKey = `${UPSTASH_KEY_PREFIX}${key}`;
  const endpoint = `${restUrl.replace(/\/+$/, "")}/pipeline`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", fullKey],
        ["PEXPIRE", fullKey, windowMs, "NX"],
        ["PTTL", fullKey],
      ]),
      signal: AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Upstash REST returned HTTP ${res.status}`);
    }

    const payload = (await res.json()) as Array<{
      result?: unknown;
      error?: string;
    }>;

    if (!Array.isArray(payload) || payload.length < 3 || payload[0]?.error) {
      throw new Error("Unexpected Upstash pipeline response");
    }

    const count = Number(payload[0]?.result);
    const pttlMs = Number(payload[2]?.result);
    if (!Number.isFinite(count) || count < 1) {
      throw new Error("Invalid INCR counter from Upstash");
    }

    const effectiveTtlMs =
      Number.isFinite(pttlMs) && pttlMs > 0 ? pttlMs : windowMs;

    if (count > limit) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(effectiveTtlMs / 1000)),
        remaining: 0,
      };
    }

    return {
      allowed: true,
      retryAfterSec: 0,
      remaining: Math.max(0, limit - count),
    };
  } catch (error) {
    logger.warn(
      "Distributed rate limit fell back to local memory store",
      { key },
      error
    );
    return checkRateLimit(key, limit, windowMs);
  }
}

export function rateLimitExceededResponse(
  retryAfterSec: number,
  message = "Bạn thao tác quá nhanh, vui lòng thử lại sau."
) {
  return NextResponse.json(
    { message },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
      },
    }
  );
}
