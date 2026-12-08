import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const API_ROOT = path.resolve(process.cwd(), "src/app/api");

function collectRouteFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRouteFiles(fullPath));
    } else if (entry.name === "route.ts") {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function toPosixRelative(filePath: string): string {
  return path.relative(process.cwd(), filePath).split(path.sep).join("/");
}

const ALL_ROUTE_FILES = collectRouteFiles(API_ROOT);

describe("API route security & clean-code static contracts", () => {
  it("discovers the complete API route surface (sanity check >= 80 routes)", () => {
    expect(ALL_ROUTE_FILES.length).toBeGreaterThanOrEqual(80);
  });

  it("enforces getCurrentAdmin or requireAdmin on every /api/admin/** route (except /api/admin/auth/*)", () => {
    const adminRoutes = ALL_ROUTE_FILES.filter((f) => {
      const rel = toPosixRelative(f);
      return (
        rel.startsWith("src/app/api/admin/") &&
        !rel.startsWith("src/app/api/admin/auth/")
      );
    });

    expect(adminRoutes.length).toBeGreaterThan(20);

    const violations: string[] = [];
    for (const file of adminRoutes) {
      const content = fs.readFileSync(file, "utf8");
      if (!/\b(getCurrentAdmin|requireAdmin)\b/.test(content)) {
        violations.push(toPosixRelative(file));
      }
    }

    expect(violations).toEqual([]);
  });

  it("enforces getCurrentUser on every /api/client/account/** and /api/client/wishlist/** route", () => {
    const memberRoutes = ALL_ROUTE_FILES.filter((f) => {
      const rel = toPosixRelative(f);
      return (
        rel.startsWith("src/app/api/client/account/") ||
        rel.startsWith("src/app/api/client/wishlist/")
      );
    });

    expect(memberRoutes.length).toBeGreaterThanOrEqual(7);

    const violations: string[] = [];
    for (const file of memberRoutes) {
      const content = fs.readFileSync(file, "utf8");
      if (!/\bgetCurrentUser\b/.test(content)) {
        violations.push(toPosixRelative(file));
      }
    }

    expect(violations).toEqual([]);
  });

  it("enforces rate limiting on all auth and public mutation routes", () => {
    const requiredRateLimitedRoutes = [
      "src/app/api/admin/auth/login/route.ts",
      "src/app/api/admin/auth/forgot-password/route.ts",
      "src/app/api/admin/auth/otp-password/route.ts",
      "src/app/api/admin/auth/reset-password/route.ts",
      "src/app/api/client/auth/login/route.ts",
      "src/app/api/client/auth/register/route.ts",
      "src/app/api/client/auth/forgot-password/route.ts",
      "src/app/api/client/auth/otp-password/route.ts",
      "src/app/api/client/auth/reset-password/route.ts",
      "src/app/api/client/contacts/route.ts",
      "src/app/api/client/orders/route.ts",
      "src/app/api/client/orders/lookup/route.ts",
      "src/app/api/client/orders/claim/route.ts",
      "src/app/api/client/orders/[code]/cancel/route.ts",
      "src/app/api/client/orders/[code]/status/route.ts",
      "src/app/api/client/ai/chat/route.ts",
      "src/app/api/upload/route.ts",
    ];

    const missingFiles: string[] = [];
    const missingRateLimit: string[] = [];

    for (const rel of requiredRateLimitedRoutes) {
      const fullPath = path.resolve(process.cwd(), rel);
      if (!fs.existsSync(fullPath)) {
        missingFiles.push(rel);
        continue;
      }
      const content = fs.readFileSync(fullPath, "utf8");
      if (!/\bcheckRateLimit(?:Async)?\b/.test(content)) {
        missingRateLimit.push(rel);
      }
    }

    expect(missingFiles).toEqual([]);
    expect(missingRateLimit).toEqual([]);
  });

  it("contains zero empty catch {} blocks across all API route handlers", () => {
    const violations: string[] = [];
    for (const file of ALL_ROUTE_FILES) {
      const content = fs.readFileSync(file, "utf8");
      if (/catch\s*(?:\([^)]*\))?\s*\{\s*\}/.test(content)) {
        violations.push(toPosixRelative(file));
      }
    }

    expect(violations).toEqual([]);
  });

  it("enforces CRON_SECRET verification on all /api/cron/** endpoints", () => {
    const cronRoutes = ALL_ROUTE_FILES.filter((f) =>
      toPosixRelative(f).startsWith("src/app/api/cron/")
    );
    expect(cronRoutes.length).toBeGreaterThanOrEqual(2);

    const violations: string[] = [];
    for (const file of cronRoutes) {
      const content = fs.readFileSync(file, "utf8");
      if (!content.includes("CRON_SECRET")) {
        violations.push(toPosixRelative(file));
      }
    }

    expect(violations).toEqual([]);
  });

  it("enforces HMAC signature verification on /api/webhooks/payment", () => {
    const webhookFile = path.resolve(
      process.cwd(),
      "src/app/api/webhooks/payment/route.ts"
    );
    expect(fs.existsSync(webhookFile)).toBe(true);
    const content = fs.readFileSync(webhookFile, "utf8");
    expect(content).toContain("processSignedPaymentWebhook");
    expect(content).toContain("x-webhook-signature");
  });

  it("exposes /api/healthz and /api/health probe endpoints", () => {
    const healthz = path.resolve(process.cwd(), "src/app/api/healthz/route.ts");
    const health = path.resolve(process.cwd(), "src/app/api/health/route.ts");
    expect(fs.existsSync(healthz)).toBe(true);
    expect(fs.existsSync(health)).toBe(true);
    expect(fs.readFileSync(healthz, "utf8")).toContain("isShuttingDown");
    expect(fs.readFileSync(health, "utf8")).toContain("isShuttingDown");
  });

  it("enforces audit logging on destructive and high-risk admin mutations", () => {
    const auditProtectedRoutes = [
      "src/app/api/admin/orders/[id]/route.ts",
      "src/app/api/admin/settings/roles/[id]/route.ts",
      "src/app/api/admin/settings/accounts/[id]/route.ts",
      "src/app/api/admin/profile/logout-all/route.ts",
    ];
    for (const rel of auditProtectedRoutes) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
      expect(content).toContain("recordAuditLog");
    }
  });

  it("enforces tokenVersion or session invalidation on logout-all endpoints", () => {
    const logoutAllRoutes = [
      "src/app/api/admin/profile/logout-all/route.ts",
      "src/app/api/client/account/logout-all/route.ts",
    ];
    for (const rel of logoutAllRoutes) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
      expect(content).toContain("tokenVersion");
    }
  });

  it("avoids raw console.log statements inside API route handlers", () => {
    const violations: string[] = [];
    for (const file of ALL_ROUTE_FILES) {
      const content = fs.readFileSync(file, "utf8");
      if (/\bconsole\.log\s*\(/.test(content)) {
        violations.push(toPosixRelative(file));
      }
    }
    expect(violations).toEqual([]);
  });
});
