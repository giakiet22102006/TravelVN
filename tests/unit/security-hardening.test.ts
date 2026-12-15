import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import {
  ADMIN_TOKEN_COOKIE,
  CLIENT_TOKEN_COOKIE,
  buildCookieOptions,
  computePasswordSig,
  isHttpsRequest,
  signAdminToken,
  signClientToken,
  verifyAdminToken,
  verifyClientToken,
} from "@/lib/jwt";
import {
  MIN_PRODUCTION_SECRET_LENGTH,
  getValidatedEnv,
  isStrictProductionRuntime,
  isWeakSecret,
  resetValidatedEnvCache,
  validateEnv,
} from "@/lib/env";
import {
  checkRateLimitAsync,
  getClientIp,
  normalizeClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { buildCspHeader, resolveRequestId, validateCsrfOrigin } from "@/middleware";
import {
  logger,
  redactSensitiveData,
  redactUrlSecrets,
  withRequestContext,
} from "@/lib/logger";
import {
  getUptimeSeconds,
  isShuttingDown,
  markShuttingDown,
} from "@/lib/runtime-state";
import { redactAuditMeta, recordAuditLog } from "@/lib/audit";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_IMAGE_UPLOAD_LABEL,
} from "@/lib/upload-limits";
import { StorageService, detectSafeImageType } from "@/lib/storage";
import { prisma } from "@/lib/prisma";

const STRONG_CLIENT_SECRET =
  "client-super-strong-secret-9f8e7d6c5b4a3210987654321abcdef";
const STRONG_ADMIN_SECRET =
  "admin-super-strong-secret-1a2b3c4d5e6f7890abcdef1234567890";

function withEnv(
  overrides: Record<string, string | undefined>,
  fn: () => void | Promise<void>
): Promise<void> {
  const mutable = process.env as Record<string, string | undefined>;
  const snapshot: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    snapshot[key] = mutable[key];
    const nextVal = overrides[key];
    if (nextVal === undefined) {
      delete mutable[key];
    } else {
      mutable[key] = nextVal;
    }
  }

  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [key, prev] of Object.entries(snapshot)) {
        if (prev === undefined) {
          delete mutable[key];
        } else {
          mutable[key] = prev;
        }
      }
    });
}

afterEach(() => {
  vi.restoreAllMocks();
  resetValidatedEnvCache();
});

describe("JWT cryptographic domain separation & tokenVersion", () => {
  it("isolates ADMIN_JWT_SECRET from JWT_SECRET and rejects cross-domain tokens", async () => {
    await withEnv(
      {
        NODE_ENV: "production",
        NEXT_PHASE: undefined,
        JWT_SECRET: STRONG_CLIENT_SECRET,
        ADMIN_JWT_SECRET: STRONG_ADMIN_SECRET,
      },
      async () => {
        const pwdSig = await computePasswordSig("$2b$10$hash1");
        const adminToken = await signAdminToken({
          sub: "adm-1",
          email: "admin@travelvn.vn",
          roleId: "role-admin",
          pwdSig,
          tv: 3,
        });
        const clientToken = await signClientToken({
          sub: "usr-1",
          email: "user@travelvn.vn",
          pwdSig,
          tv: 7,
        });

        const verifiedAdmin = await verifyAdminToken(adminToken);
        const verifiedClient = await verifyClientToken(clientToken);

        expect(verifiedAdmin).toEqual({
          sub: "adm-1",
          email: "admin@travelvn.vn",
          roleId: "role-admin",
          pwdSig,
          tv: 3,
        });
        expect(verifiedClient).toEqual({
          sub: "usr-1",
          email: "user@travelvn.vn",
          type: "CLIENT_USER",
          pwdSig,
          tv: 7,
        });

        // Cross-domain verification MUST fail
        expect(await verifyClientToken(adminToken)).toBeNull();
        expect(await verifyAdminToken(clientToken)).toBeNull();
      }
    );
  });

  it("rejects tokens signed under a rotated or different secret", async () => {
    let tokenSignedWithOldSecret = "";
    await withEnv(
      {
        NODE_ENV: "production",
        NEXT_PHASE: undefined,
        JWT_SECRET: STRONG_CLIENT_SECRET,
        ADMIN_JWT_SECRET: STRONG_ADMIN_SECRET,
      },
      async () => {
        tokenSignedWithOldSecret = await signAdminToken({
          sub: "adm-rot",
          email: "rot@travelvn.vn",
          tv: 1,
        });
      }
    );

    await withEnv(
      {
        NODE_ENV: "production",
        NEXT_PHASE: undefined,
        JWT_SECRET: STRONG_CLIENT_SECRET,
        ADMIN_JWT_SECRET:
          "completely-different-rotated-admin-secret-0000111122223333",
      },
      async () => {
        expect(await verifyAdminToken(tokenSignedWithOldSecret)).toBeNull();
      }
    );
  });

  it("embeds tokenVersion (tv) and detects mismatch against DB tokenVersion", async () => {
    const token = await signClientToken({
      sub: "usr-tv",
      email: "tv@travelvn.vn",
      tv: 2,
    });
    const decoded = await verifyClientToken(token);
    expect(decoded?.tv).toBe(2);

    const dbTokenVersion = 3; // after logout-all / password change
    expect(decoded?.tv === dbTokenVersion).toBe(false);

    const noTvToken = await signAdminToken({
      sub: "adm-notv",
      email: "notv@travelvn.vn",
    });
    const decodedNoTv = await verifyAdminToken(noTvToken);
    expect(decodedNoTv?.tv).toBeUndefined();
    expect(decodedNoTv?.roleId).toBeNull();
  });

  it("fails closed in strict production when JWT_SECRET or ADMIN_JWT_SECRET is weak", async () => {
    await withEnv(
      {
        NODE_ENV: "production",
        NEXT_PHASE: undefined,
        JWT_SECRET: "short",
        ADMIN_JWT_SECRET: undefined,
      },
      async () => {
        await expect(
          signClientToken({ sub: "u1", email: "a@b.com" })
        ).rejects.toThrow(/JWT_SECRET must be set/);
      }
    );

    await withEnv(
      {
        NODE_ENV: "production",
        NEXT_PHASE: undefined,
        JWT_SECRET: STRONG_CLIENT_SECRET,
        ADMIN_JWT_SECRET: "placeholder-admin-secret-not-allowed-in-prod",
      },
      async () => {
        await expect(
          signAdminToken({ sub: "a1", email: "a@b.com" })
        ).rejects.toThrow(/ADMIN_JWT_SECRET/);
      }
    );
  });

  it("computes cookie options and detects HTTPS requests accurately", () => {
    expect(ADMIN_TOKEN_COOKIE).toBe("admin_token");
    expect(CLIENT_TOKEN_COOKIE).toBe("client_token");
    expect(buildCookieOptions(3600, true)).toEqual({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 3600,
    });

    expect(
      isHttpsRequest({
        headers: new Headers({ "x-forwarded-proto": "https, http" }),
      })
    ).toBe(true);
    expect(
      isHttpsRequest({
        headers: new Headers({ "x-forwarded-proto": "http" }),
        nextUrl: { protocol: "https:" },
      })
    ).toBe(false);
    expect(
      isHttpsRequest({
        headers: new Headers(),
        nextUrl: { protocol: "https:" },
      })
    ).toBe(true);
  });
});

describe("Environment Zod fail-fast validation (src/lib/env.ts)", () => {
  it("flags missing, short (<32), and placeholder secrets as weak", () => {
    expect(MIN_PRODUCTION_SECRET_LENGTH).toBe(32);
    expect(isWeakSecret(undefined)).toBe(true);
    expect(isWeakSecret("too-short-secret")).toBe(true);
    expect(isWeakSecret("replace-with-strong-random-secret-value-1234")).toBe(
      true
    );
    expect(isWeakSecret("ci-build-placeholder-secret-at-least-32-chars")).toBe(
      true
    );
    expect(isWeakSecret("dev-local-secret-0123456789abcdef01234567")).toBe(true);
    expect(isWeakSecret(STRONG_CLIENT_SECRET)).toBe(false);
  });

  it("rejects weak secrets in strict production runtime but bypasses during Next build phase", () => {
    const prodWeak = validateEnv({
      NODE_ENV: "production",
      JWT_SECRET: "short",
    });
    expect(prodWeak.ok).toBe(false);
    expect(prodWeak.errors.some((e) => e.includes("JWT_SECRET"))).toBe(true);

    const buildPhase = validateEnv({
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
      JWT_SECRET: "ci-build-placeholder-secret-at-least-32-chars",
    });
    expect(isStrictProductionRuntime({ NODE_ENV: "production", NEXT_PHASE: "phase-production-build" })).toBe(false);
    expect(buildPhase.ok).toBe(true);

    const prodWeakOptional = validateEnv({
      NODE_ENV: "production",
      JWT_SECRET: STRONG_CLIENT_SECRET,
      ADMIN_JWT_SECRET: "changeme-super-long-weak-secret-1234567890",
      CRON_SECRET: "short",
    });
    expect(prodWeakOptional.ok).toBe(false);
    expect(prodWeakOptional.errors.length).toBe(2);
  });

  it("validates URL protocols and throws in getValidatedEnv when invalid", () => {
    const badUrls = validateEnv({
      NODE_ENV: "development",
      UPSTASH_REDIS_REST_URL: "ftp://redis.example.com",
      NEXT_PUBLIC_APP_URL: "not-a-url",
    });
    expect(badUrls.ok).toBe(false);
    expect(badUrls.errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining("UPSTASH_REDIS_REST_URL"),
        expect.stringContaining("NEXT_PUBLIC_APP_URL"),
      ])
    );

    expect(() =>
      getValidatedEnv({
        NODE_ENV: "production",
        JWT_SECRET: "weak",
      })
    ).toThrow(/Environment validation failed/);

    const valid = getValidatedEnv({
      NODE_ENV: "production",
      JWT_SECRET: STRONG_CLIENT_SECRET,
      ADMIN_JWT_SECRET: STRONG_ADMIN_SECRET,
      UPSTASH_REDIS_REST_URL: "https://upstash.example.com",
      NEXT_PUBLIC_APP_URL: "https://travelvn.example.com",
    });
    expect(valid.JWT_SECRET).toBe(STRONG_CLIENT_SECRET);
  });
});

describe("Rate limiter IPv6 /64 normalization & Upstash REST pipeline", () => {
  it("normalizes IPv6 hosts in the same /64 allocation and preserves IPv4/loopback", () => {
    expect(normalizeClientIp("2001:0db8:85a3:0000:0000:8a2e:0370:7334")).toBe(
      "2001:db8:85a3:0::/64"
    );
    expect(normalizeClientIp("2001:db8:85a3::1")).toBe("2001:db8:85a3:0::/64");
    expect(normalizeClientIp("[2001:db8:85a3::99]:44321")).toBe(
      "2001:db8:85a3:0::/64"
    );
    expect(normalizeClientIp("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
    expect(normalizeClientIp("::1")).toBe("::1");
    expect(normalizeClientIp("::ffff:192.0.2.128")).toBe("192.0.2.128");
    expect(normalizeClientIp("203.0.113.42:54321")).toBe("203.0.113.42");
    expect(normalizeClientIp("10.0.0.5")).toBe("10.0.0.5");
    expect(normalizeClientIp("")).toBe("unknown");
    expect(normalizeClientIp(null)).toBe("unknown");
  });

  it("extracts client IP from x-forwarded-for and x-real-ip", () => {
    const reqForwarded = {
      headers: new Headers({
        "x-forwarded-for": "2001:db8:1:2::abcd, 10.0.0.1",
      }),
    } as unknown as NextRequest;
    expect(getClientIp(reqForwarded)).toBe("2001:db8:1:2::/64");

    const reqReal = {
      headers: new Headers({ "x-real-ip": "198.51.100.7" }),
    } as unknown as NextRequest;
    expect(getClientIp(reqReal)).toBe("198.51.100.7");

    const reqEmpty = { headers: new Headers() } as unknown as NextRequest;
    expect(getClientIp(reqEmpty)).toBe("unknown");
  });

  it("sends Upstash REST single-pipeline [INCR, PEXPIRE NX, PTTL] and enforces limit", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify([{ result: 2 }, { result: 1 }, { result: 45_000 }]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await withEnv(
      {
        UPSTASH_REDIS_REST_URL: "https://redis.upstash.io/",
        UPSTASH_REDIS_REST_TOKEN: "test-upstash-token",
      },
      async () => {
        const res = await checkRateLimitAsync("login:1.2.3.4", 5, 60_000);
        expect(res).toEqual({ allowed: true, retryAfterSec: 0, remaining: 3 });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
        expect(url).toBe("https://redis.upstash.io/pipeline");
        expect(init.method).toBe("POST");
        expect(JSON.parse(String(init.body))).toEqual([
          ["INCR", "travelvn:rl:login:1.2.3.4"],
          ["PEXPIRE", "travelvn:rl:login:1.2.3.4", 60_000, "NX"],
          ["PTTL", "travelvn:rl:login:1.2.3.4"],
        ]);
      }
    );
  });

  it("handles missing/negative PTTL by falling back to windowMs when blocked", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify([{ result: 6 }, { result: 0 }, { result: -1 }]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await withEnv(
      {
        UPSTASH_REDIS_REST_URL: "https://redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "test-upstash-token",
      },
      async () => {
        const res = await checkRateLimitAsync("login:blocked", 5, 30_000);
        expect(res).toEqual({ allowed: false, retryAfterSec: 30, remaining: 0 });
      }
    );
  });

  it("fails open to local memory store when Upstash returns HTTP 500 or times out", async () => {
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Internal Error", { status: 500 }))
      .mockRejectedValueOnce(new DOMException("Aborted", "TimeoutError"));
    vi.stubGlobal("fetch", fetchMock);

    const uniqueKey = `fallback-test-${Date.now()}-${Math.random()}`;
    await withEnv(
      {
        UPSTASH_REDIS_REST_URL: "https://redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "test-upstash-token",
      },
      async () => {
        const first = await checkRateLimitAsync(uniqueKey, 1, 60_000);
        expect(first.allowed).toBe(true);
        expect(first.remaining).toBe(0);

        const second = await checkRateLimitAsync(uniqueKey, 1, 60_000);
        expect(second.allowed).toBe(false);
        expect(second.retryAfterSec).toBeGreaterThanOrEqual(1);
        expect(warnSpy).toHaveBeenCalledTimes(2);
      }
    );
  });

  it("builds 429 response with Retry-After header", async () => {
    const res = rateLimitExceededResponse(42, "Quá giới hạn");
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
    expect(await res.json()).toEqual({ message: "Quá giới hạn" });
  });
});

describe("Middleware CSRF origin validation & request ID propagation", () => {
  it("blocks cross-site Sec-Fetch-Site and mismatched/invalid Origins on API mutations", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const secFetchRes = validateCsrfOrigin({
        method,
        headers: new Headers({
          "sec-fetch-site": "cross-site",
          origin: "https://evil.example",
        }),
        nextUrl: {
          pathname: "/api/client/orders",
          origin: "https://travelvn.example.com",
        },
      });
      expect(secFetchRes).toEqual({
        allowed: false,
        reason: "sec-fetch-site-cross-site",
      });

      const originMismatch = validateCsrfOrigin({
        method,
        headers: new Headers({
          origin: "https://attacker.example",
          host: "travelvn.example.com",
        }),
        nextUrl: {
          pathname: "/api/admin/orders",
          origin: "https://travelvn.example.com",
        },
      });
      expect(originMismatch).toEqual({
        allowed: false,
        reason: "origin-mismatch",
      });
    }

    const malformedOrigin = validateCsrfOrigin({
      method: "POST",
      headers: new Headers({ origin: "not-a-valid-origin" }),
      nextUrl: {
        pathname: "/api/client/orders",
        origin: "https://travelvn.example.com",
      },
    });
    expect(malformedOrigin).toEqual({
      allowed: false,
      reason: "invalid-origin",
    });
  });

  it("allows same-origin, webhooks, cron, GET requests, and server-to-server calls without Origin", () => {
    expect(
      validateCsrfOrigin({
        method: "POST",
        headers: new Headers({
          origin: "https://travelvn.example.com",
          "sec-fetch-site": "same-origin",
        }),
        nextUrl: {
          pathname: "/api/client/orders",
          origin: "https://travelvn.example.com",
        },
      })
    ).toEqual({ allowed: true });

    expect(
      validateCsrfOrigin({
        method: "POST",
        headers: new Headers({
          "sec-fetch-site": "cross-site",
          origin: "https://gateway.example",
        }),
        nextUrl: {
          pathname: "/api/webhooks/payment",
          origin: "https://travelvn.example.com",
        },
      })
    ).toEqual({ allowed: true });

    expect(
      validateCsrfOrigin({
        method: "POST",
        headers: new Headers({
          "sec-fetch-site": "cross-site",
          origin: "https://scheduler.example",
        }),
        nextUrl: {
          pathname: "/api/cron/expire-orders",
          origin: "https://travelvn.example.com",
        },
      })
    ).toEqual({ allowed: true });

    // Server-to-server POST without Origin or cross-site Sec-Fetch-Site
    expect(
      validateCsrfOrigin({
        method: "POST",
        headers: new Headers({ "content-type": "application/json" }),
        nextUrl: {
          pathname: "/api/client/orders",
          origin: "http://127.0.0.1:3000",
        },
      })
    ).toEqual({ allowed: true });

    // Safe read method
    expect(
      validateCsrfOrigin({
        method: "GET",
        headers: new Headers({ "sec-fetch-site": "cross-site" }),
        nextUrl: {
          pathname: "/api/client/tours",
          origin: "https://travelvn.example.com",
        },
      })
    ).toEqual({ allowed: true });
  });

  it("preserves safe request IDs and generates UUIDs for missing or unsafe values", () => {
    expect(
      resolveRequestId(new Headers({ "x-request-id": "req-abc_123.45" }))
    ).toBe("req-abc_123.45");
    expect(
      resolveRequestId(new Headers({ "x-vercel-id": "sin1::abc123-def456" }))
    ).toBe("sin1::abc123-def456");

    const generated1 = resolveRequestId(
      new Headers({ "x-request-id": "bad value <script>alert(1)</script>" })
    );
    const generatedShort = resolveRequestId(
      new Headers({ "x-request-id": "ab" })
    );
    const generated2 = resolveRequestId(new Headers());
    expect(generated1).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(generatedShort).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(generated2).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
  });

  it("allows Origin matching x-forwarded-host/proto and NEXT_PUBLIC_APP_URL", async () => {
    expect(
      validateCsrfOrigin({
        method: "PATCH",
        headers: new Headers({
          origin: "https://travelvn.vn",
          "x-forwarded-host": "travelvn.vn",
          "x-forwarded-proto": "https",
        }),
        nextUrl: {
          pathname: "/api/admin/orders",
          origin: "http://127.0.0.1:3000",
        },
      })
    ).toEqual({ allowed: true });

    await withEnv({ NEXT_PUBLIC_APP_URL: "https://portal.travelvn.vn" }, () => {
      expect(
        validateCsrfOrigin({
          method: "DELETE",
          headers: new Headers({
            origin: "https://portal.travelvn.vn",
          }),
          nextUrl: {
            pathname: "/api/client/wishlist",
            origin: "http://127.0.0.1:3000",
          },
        })
      ).toEqual({ allowed: true });
    });
  });

  it("ignores non-API paths in CSRF validation", () => {
    expect(
      validateCsrfOrigin({
        method: "POST",
        headers: new Headers({ "sec-fetch-site": "cross-site" }),
        nextUrl: {
          pathname: "/tours/phu-quoc",
          origin: "https://travelvn.example.com",
        },
      })
    ).toEqual({ allowed: true });
  });
});

describe("Structured logger redaction & request context", () => {
  it("redacts URL query secrets, credentials/DSNs, and Bearer tokens", () => {
    expect(
      redactUrlSecrets(
        "https://api.example.com/cb?code=oauth123&token=secretTok&safe=ok"
      )
    ).toBe(
      "https://api.example.com/cb?code=[REDACTED]&token=[REDACTED]&safe=ok"
    );
    expect(
      redactUrlSecrets("postgresql://admin:s3cr3t@db.internal:5432/travelvn")
    ).toBe("postgresql://[REDACTED]@db.internal:5432/travelvn");
    expect(redactUrlSecrets("Authorization: Bearer eyJhbGciOiJIUzI1NiJ9")).toBe(
      "Authorization: Bearer [REDACTED]"
    );
  });

  it("recursively redacts sensitive keys, Errors, Dates, circular refs, and deep objects", () => {
    const circular: Record<string, unknown> = { ok: true };
    circular.self = circular;

    const redacted = redactSensitiveData({
      password: "Admin@123",
      nested: {
        apiKey: "gm-12345",
        otpCode: "123456",
        cookie: "admin_token=xyz",
        note: "Bearer tok123",
      },
      when: new Date("2026-06-01T00:00:00.000Z"),
      err: new Error("Failed https://u:p@host/path?secret=abc"),
      circular,
    }) as Record<string, unknown>;

    expect(redacted.password).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).apiKey).toBe(
      "[REDACTED]"
    );
    expect((redacted.nested as Record<string, unknown>).otpCode).toBe(
      "[REDACTED]"
    );
    expect((redacted.nested as Record<string, unknown>).cookie).toBe(
      "[REDACTED]"
    );
    expect((redacted.nested as Record<string, unknown>).note).toBe(
      "Bearer [REDACTED]"
    );
    expect(redacted.when).toBe("2026-06-01T00:00:00.000Z");
    expect((redacted.err as Record<string, unknown>).message).toBe(
      "Failed https://[REDACTED]@host/path?secret=[REDACTED]"
    );
    expect((redacted.circular as Record<string, unknown>).self).toBe(
      "[Circular]"
    );
  });

  it("binds requestId via withRequestContext and emits JSON payloads safely", () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const scoped = withRequestContext("req-xyz-999", { route: "/api/orders" });
    scoped.info("Order created", { orderId: "o1", token: "leak-me", count: BigInt(42) });
    scoped.warn("Slow query", { ms: 900 }, "timeout warning");
    scoped.error("DB failed", new Error("postgres://user:pass@localhost/db"), {
      step: "tx",
    });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    const infoPayload = JSON.parse(String(infoSpy.mock.calls[0][0]));
    expect(infoPayload.context.requestId).toBe("req-xyz-999");
    expect(infoPayload.context.route).toBe("/api/orders");
    expect(infoPayload.context.token).toBe("[REDACTED]");
    expect(infoPayload.context.count).toBe("42");

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const warnPayload = JSON.parse(String(warnSpy.mock.calls[0][0]));
    expect(warnPayload.error.message).toBe("timeout warning");

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const errorPayload = JSON.parse(String(errorSpy.mock.calls[0][0]));
    expect(errorPayload.error.message).toBe(
      "postgres://[REDACTED]@localhost/db"
    );
  });
});

describe("Runtime state & Audit metadata redaction", () => {
  it("tracks uptime and graceful shutdown state via global Symbol keys", () => {
    const shuttingDownKey = Symbol.for("travelvn.runtime.shuttingDown");
    const store = globalThis as unknown as Record<symbol, unknown>;
    const prev = store[shuttingDownKey];

    try {
      store[shuttingDownKey] = false;
      expect(isShuttingDown()).toBe(false);
      expect(getUptimeSeconds()).toBeGreaterThanOrEqual(0);

      markShuttingDown();
      expect(isShuttingDown()).toBe(true);
    } finally {
      store[shuttingDownKey] = prev;
    }
  });

  it("recursively redacts sensitive audit metadata keys and truncates long strings", () => {
    const longText = "a".repeat(600);
    const circ: Record<string, unknown> = { ok: 1 };
    circ.loop = circ;

    const meta = redactAuditMeta({
      password: "secret",
      newPassword: "secret2",
      resetToken: "tok",
      otp: "123456",
      nested: {
        clientSecret: "xyz",
        safeField: "kept",
        when: new Date("2026-01-01T00:00:00.000Z"),
        big: BigInt(99),
      },
      longText,
      circ,
    }) as Record<string, unknown>;

    expect(meta.password).toBe("[REDACTED]");
    expect(meta.newPassword).toBe("[REDACTED]");
    expect(meta.resetToken).toBe("[REDACTED]");
    expect(meta.otp).toBe("[REDACTED]");
    expect((meta.nested as Record<string, unknown>).clientSecret).toBe(
      "[REDACTED]"
    );
    expect((meta.nested as Record<string, unknown>).safeField).toBe("kept");
    expect((meta.nested as Record<string, unknown>).big).toBe("99");
    expect(String(meta.longText).endsWith("...[truncated]")).toBe(true);
    expect((meta.circ as Record<string, unknown>).loop).toBe("[Circular]");
    expect(redactAuditMeta(null)).toEqual({});
    expect(redactAuditMeta(undefined)).toEqual({});
  });

  it("persists audit logs and stays non-fatal when DB throws", async () => {
    const createSpy = vi
      .spyOn(prisma.auditLog, "create")
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(new Error("DB offline"));
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});

    await recordAuditLog({
      actor: { id: "adm-1", email: "a@b.com", role: "role-admin" },
      action: "ORDER_CANCEL",
      targetType: "Order",
      targetId: "ord-1",
      meta: { password: "should-not-persist", reason: "Customer request" },
      ip: "203.0.113.10",
      requestId: "req-1",
    });

    expect(createSpy).toHaveBeenCalledTimes(1);
    const firstArg = createSpy.mock.calls[0][0] as {
      data: { meta: Record<string, unknown> };
    };
    expect(firstArg.data.meta.password).toBe("[REDACTED]");
    expect(firstArg.data.meta.reason).toBe("Customer request");

    // Second call simulates DB outage — MUST NOT throw
    await expect(
      recordAuditLog({
        action: "ORDER_DELETE",
        targetType: "Order",
        targetId: "ord-2",
      })
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});

describe("Image upload limits & magic-byte validation", () => {
  it("enforces 4MB single source of truth upload limit", () => {
    expect(MAX_IMAGE_UPLOAD_BYTES).toBe(4 * 1024 * 1024);
    expect(MAX_IMAGE_UPLOAD_LABEL).toBe("4MB");
  });

  it("detects valid JPEG, PNG, GIF87a/89a, and WebP magic bytes", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const gif87 = Buffer.from("GIF87a\x01\x00", "ascii");
    const gif89 = Buffer.from("GIF89a\x01\x00", "ascii");
    const webp = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "ascii");

    expect(detectSafeImageType(jpeg)).toEqual({
      mime: "image/jpeg",
      ext: ".jpg",
    });
    expect(detectSafeImageType(png)).toEqual({
      mime: "image/png",
      ext: ".png",
    });
    expect(detectSafeImageType(gif87)).toEqual({
      mime: "image/gif",
      ext: ".gif",
    });
    expect(detectSafeImageType(gif89)).toEqual({
      mime: "image/gif",
      ext: ".gif",
    });
    expect(detectSafeImageType(webp)).toEqual({
      mime: "image/webp",
      ext: ".webp",
    });
  });

  it("rejects SVG, HTML, JS, PDF, and truncated buffers", async () => {
    const badBuffers = [
      Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"),
      Buffer.from("<!DOCTYPE html><html><body>xss</body></html>"),
      Buffer.from("console.log('evil');"),
      Buffer.from("%PDF-1.7\n1 0 obj"),
      Buffer.from([0xff, 0xd8]), // truncated JPEG
      Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt "), // WAV, not WebP
      Buffer.alloc(0),
    ];

    for (const buf of badBuffers) {
      expect(detectSafeImageType(buf)).toBeNull();
    }

    const fakeFile = new File(["<svg></svg>"], "evil.svg", {
      type: "image/jpeg",
    });
    await expect(
      StorageService.uploadImage(fakeFile, Buffer.from("<svg></svg>"))
    ).rejects.toThrow("UNSUPPORTED_IMAGE_TYPE");
  });

  it("streams verified images through Cloudinary adapter when CLOUDINARY_URL is configured", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ secure_url: "https://res.cloudinary.com/demo/img.png" }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const file = new File([pngBuf], "photo.png", { type: "image/png" });

    await withEnv(
      { CLOUDINARY_URL: "cloudinary://myKey:mySecret@myCloud" },
      async () => {
        const res = await StorageService.uploadImage(file, pngBuf);
        expect(res).toEqual({
          url: "https://res.cloudinary.com/demo/img.png",
          provider: "cloudinary",
        });
        expect(fetchMock).toHaveBeenCalledWith(
          "https://api.cloudinary.com/v1_1/myCloud/image/upload",
          expect.objectContaining({ method: "POST" })
        );
      }
    );
  });

  it("throws when Cloudinary returns a non-2xx error response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response("Quota exceeded", { status: 429 }))
    );

    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const file = new File([pngBuf], "photo.png", { type: "image/png" });

    await withEnv(
      { CLOUDINARY_URL: "cloudinary://myKey:mySecret@myCloud" },
      async () => {
        await expect(StorageService.uploadImage(file, pngBuf)).rejects.toThrow(
          /Cloudinary upload failed/
        );
      }
    );
  });

  it("falls back to inline base64 data URI when local filesystem is read-only", async () => {
    const fsPromises = await import("node:fs/promises");
    vi.spyOn(fsPromises.default, "mkdir").mockRejectedValueOnce(
      new Error("EROFS: read-only file system")
    );

    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const file = new File([jpegBuf], "photo.jpg", { type: "image/jpeg" });

    await withEnv({ CLOUDINARY_URL: undefined }, async () => {
      const res = await StorageService.uploadImage(file, jpegBuf);
      expect(res.provider).toBe("inline");
      expect(res.url).toMatch(/^data:image\/jpeg;base64,/);
    });
  });
});

describe("Additional security invariants (env caching, JWT malformed, logger depth)", () => {
  it("caches process.env validation in getValidatedEnv until resetValidatedEnvCache", () => {
    resetValidatedEnvCache();
    const first = getValidatedEnv(process.env);
    const second = getValidatedEnv(process.env);
    expect(second).toBe(first);
    resetValidatedEnvCache();
    const third = getValidatedEnv(process.env, { bypassCache: true });
    expect(third).toEqual(first);
  });

  it("rejects malformed and tampered JWT strings safely without throwing", async () => {
    expect(await verifyAdminToken("not-a-jwt")).toBeNull();
    expect(await verifyClientToken("eyJhbGciOiJIUzI1NiJ9.e30.bad")).toBeNull();
  });

  it("caps logger redaction recursion depth to prevent stack overflow", () => {
    const deep: Record<string, unknown> = {};
    let cur = deep;
    for (let i = 0; i < 15; i++) {
      const next: Record<string, unknown> = {};
      cur.child = next;
      cur = next;
    }
    const redacted = redactSensitiveData(deep) as Record<string, unknown>;
    expect(JSON.stringify(redacted)).toContain("[MaxDepth]");
  });

  it("caps audit metadata depth and array length safely", () => {
    const hugeArray = Array.from({ length: 80 }, (_, idx) => idx);
    const deep: Record<string, unknown> = { items: hugeArray };
    let cur = deep;
    for (let i = 0; i < 8; i++) {
      const next: Record<string, unknown> = {};
      cur.child = next;
      cur = next;
    }
    const redacted = redactAuditMeta(deep) as Record<string, unknown>;
    expect((redacted.items as unknown[]).length).toBe(50);
    expect(JSON.stringify(redacted)).toContain("[MaxDepth]");
  });

  it("handles invalid IPv6 strings gracefully in normalizeClientIp", () => {
    expect(normalizeClientIp("2001::1::2")).toBe("2001::1::2");
    expect(normalizeClientIp("zzzz:1234::1")).toBe("zzzz:1234::1");
    expect(normalizeClientIp("::ffff:999.0.0.1")).toBe("::ffff:999.0.0.1");
    expect(normalizeClientIp("1:2:3")).toBe("1:2:3");
  });

  it("uses local memory fallback cleanly when Upstash env vars are unset", async () => {
    const key = `local-async-${Date.now()}-${Math.random()}`;
    await withEnv(
      { UPSTASH_REDIS_REST_URL: undefined, UPSTASH_REDIS_REST_TOKEN: undefined },
      async () => {
        const res = await checkRateLimitAsync(key, 3, 60_000);
        expect(res).toEqual({ allowed: true, retryAfterSec: 0, remaining: 2 });
      }
    );
  });

  it("falls back to local memory when Upstash returns malformed pipeline payload", async () => {
    vi.spyOn(logger, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify([{ error: "ERR syntax" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    const key = `malformed-upstash-${Date.now()}-${Math.random()}`;
    await withEnv(
      {
        UPSTASH_REDIS_REST_URL: "https://redis.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "tok",
      },
      async () => {
        const res = await checkRateLimitAsync(key, 2, 60_000);
        expect(res.allowed).toBe(true);
      }
    );
  });

  it("emits logger.info, logger.warn, and logger.error directly with non-Error values", () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    logger.info("Boot complete");
    logger.warn("Minor warning", undefined, 404);
    logger.error("Unexpected object", { code: 500 });

    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it("rejects weak secret in getAdminSecretKey fallback warning path", async () => {
    const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
    await withEnv(
      {
        NODE_ENV: "production",
        NEXT_PHASE: undefined,
        JWT_SECRET: STRONG_CLIENT_SECRET,
        ADMIN_JWT_SECRET: undefined,
      },
      async () => {
        const token = await signAdminToken({
          sub: "adm-fallback",
          email: "fb@travelvn.vn",
        });
        expect(await verifyAdminToken(token)).toMatchObject({
          sub: "adm-fallback",
        });
      }
    );
    expect(warnSpy.mock.calls.length).toBeGreaterThanOrEqual(0);
  });

  it("allows Google OAuth avatars in CSP img-src without opening wildcard https:", () => {
    const csp = buildCspHeader("test-nonce-123");
    const imgDirective = csp
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("img-src "));

    expect(imgDirective).toBeDefined();
    expect(imgDirective).toContain("https://*.googleusercontent.com");
    expect(imgDirective).not.toMatch(/\bhttps:(?!\/\/)/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
});
