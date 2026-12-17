# AGENTS.md — Engineering Guidelines for TravelVN (`VN.TRAVEL`)

> **Audience:** All coding agents, subagents, and human contributors working on TravelVN.
> Read this file and the architecture docs below **before modifying any code**.

---

## 1. Project Snapshot & Architecture

- **Product:** TravelVN (`VN.TRAVEL`) — Full-stack Mini-OTA & RBAC/SRE Admin Platform (Next.js 15 App Router, React 19, TypeScript 5.7 strict, Tailwind 3.4, PostgreSQL 16, Prisma 6, Upstash Redis, `@google/genai` Interactions API SSE).
- **Scale:** 55 UI pages (36 Admin + 19 Client), 85 API route handlers, 19 Prisma models & 9 enums.
- **Directory Map:**
  - `src/app/(client)/` — Storefront, checkout, voucher, member portal (19 pages).
  - `src/app/(admin)/` — RBAC Admin dashboard & CRUD portals (36 pages).
  - `src/app/api/` — Client, Admin, Auth, Webhook, Cron, and Health endpoints (85 routes; keep synced with `openapi.json`).
  - `src/lib/` — Domain services (`orders/`, `ai/`, `ai-tools/`, `oauth.ts`, `loyalty.ts`, `payment-webhook*.ts`, `coupons-service.ts`, `jwt.ts`, `rate-limit.ts`, `permissions.ts`, `logger.ts`, `email.ts`, `env.ts`).
  - `prisma/` — `schema.prisma`, `migrations/`, `seed.ts`.
  - `tests/unit/` — Vitest unit suites (186 tests across 12 files, V8 coverage thresholds: 80% lines/funcs/stmts, 70% branches).
  - `scripts/e2e/` — 5-Tier API E2E suite (133 checks, run via `npm run test:e2e:api`).
  - `e2e/` — Playwright browser E2E suite (4 specs, run via `npm run test:e2e:browser`).
  - `docs/` — `SPECIFICATIONS.md`, `DECISIONS.md` (12 ADRs), `REVIEWER_GUIDE.md`, `PERFORMANCE.md`.

---

## 2. Read-First Checklist

Before editing any module, check the relevant source-of-truth doc:
1. [`docs/DECISIONS.md`](./docs/DECISIONS.md) — Architectural Decision Records (ADRs) you **must not violate**.
2. [`docs/SPECIFICATIONS.md`](./docs/SPECIFICATIONS.md) & [`prisma/schema.prisma`](./prisma/schema.prisma) — Data model & API contracts.
3. [`docs/REVIEWER_GUIDE.md`](./docs/REVIEWER_GUIDE.md) & [`docs/PERFORMANCE.md`](./docs/PERFORMANCE.md) — Local Docker setup, verification flows, and PostgreSQL index benchmarks.

---

## 3. Non-Negotiable Domain & Security Invariants

1. **Atomic Anti-Oversell Seat Holds:** Stock mutations MUST use conditional `updateMany` (`gte`) inside a Prisma `$transaction`. Multi-departure tours MUST reserve against a valid future `TourDeparture`, never bypassing via `departureId: null`.
2. **Signed Payment Webhooks:** Verify HMAC-SHA256 with `timingSafeEqual` using a dedicated `PAYMENT_WEBHOOK_SECRET` (never silently reuse `JWT_SECRET` in production). Enforce `eventId` idempotency and `SELECT ... FOR UPDATE` row locking **inside** `$transaction`. Rate-limit and cap untrusted payload persistence.
3. **Auth & Session Revocation:** Client and Admin JWT secrets remain isolated. Any privilege change, password reset, account lock, or OAuth account takeover protection MUST bump `tokenVersion` (`+1`) to revoke active tokens immediately.
4. **RBAC Privilege Containment:** Non-superadmin users may ONLY inspect, edit, or delete roles whose existing AND target permission sets are subsets of the caller's own permissions (`canManageRolePermissions`).
5. **Append-Only Loyalty Ledger (ADR-005):** NEVER call `.delete()` on `LoyaltyTransaction`. Reversals/adjustments must be recorded as compensating ledger entries so balances remain auditable.
6. **Observability & Resiliency:**
   - Never use `console.log`/`console.error` in runtime `src/` code — use structured `logger` from `src/lib/logger.ts`.
   - Never swallow errors with empty `catch {}`.
   - Every external HTTP `fetch()` call (Cloudinary, Google OAuth, Resend, Upstash, Gemini) MUST include an `AbortSignal.timeout(...)`.
   - Parse request JSON safely (`req.json().catch(() => null)` or Zod schema) so malformed payloads return `400`, never `500`.
7. **PII & Enumeration Safety:** Never leak account existence, OAuth-only status, lock status, or valid order codes before authentication/verification. Do not embed raw customer phone numbers in shareable/emailed URL query strings.

---

## 4. Code Style, Linter & Anti-Regression Rules

- **Strict ESLint (`npm run lint:ci` enforces `--max-warnings 0`):**
  - `no-empty: error`, `no-var: error`, `eqeqeq: warn`, `max-depth: 3`, `complexity: 18`, `no-console: warn`, `@typescript-eslint/no-explicit-any: warn`, `@typescript-eslint/no-unused-vars: warn` (prefix intentionally unused args with `_`).
- **Prettier (`.prettierrc`):** LF line endings (`endOfLine: "lf"`), 2 spaces, double quotes, semicolons, `printWidth: 100`. Run `npx prettier --write <touched-files>` before finishing.
- **Modularity:** Keep files concise (~150–400 lines) and functions flat (≤ 3 nesting levels; prefer early returns).
- **Fix-the-Class:** Whenever you fix a bug pattern (missing `req.json()` guard, missing rate limit, broken env name, RBAC check, PII query param), `grep` the entire repository and fix every sibling occurrence in scope — never patch only one spot.
- **Keep Contracts Synced:** If you add/remove/change an API route or env variable, update `openapi.json`, `.env.example`, `docker-compose.yml`, and `docs/` in the same change set.

---

## 5. Verification Commands

Run these before claiming any task is complete (on Windows PowerShell 5.1, separate commands with `;` — do NOT use `&&`):

```powershell
npx tsc --noEmit
npm run lint:ci
npm run test:coverage
npx prisma validate
npx prettier --check <modified-files>
```

For full verification (when DB / Docker is running):
```powershell
npm run build
npm run test:e2e:api
npm run test:e2e:browser
```

**Windows Shell Caveat:** Never run unbounded `Invoke-WebRequest` / `Invoke-RestMethod` — use `curl.exe -sS --max-time 10` or Node `fetch(..., { signal: AbortSignal.timeout(10000) })`. Always pass non-interactive flags (`--yes`, `-y`, `--ci`).

---

## 6. Git & Handoff Protocol

- **Atomic Commits:** 1 commit = 1 logical concern. Use Conventional Commits with subject **≤ 65 characters** (e.g. `fix(orders): reject null departureId on multi-departure tours`).
- **Git Identity:** Always preserve noreply email `344443578+giakietdev@users.noreply.github.com` and handle `giakietdev`. Never `git push --force`.
- **Stay in Scope:** Only modify files listed in your assigned task. If you discover an unrelated P0/P1 issue outside your scope, report it in your handoff summary instead of making drive-by edits.
- **Handoff Summary:** End every coding session (or PR description / out-of-repo `handoff.md`, never committed to Git) with:
  1. **Files changed** (exact paths & brief reason).
  2. **Verification evidence** (exact commands run + pass/fail output).
  3. **Remaining risks / follow-ups** for review.
