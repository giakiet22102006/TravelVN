<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/vn-travel-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/vn-travel-logo-light.svg" />
  <img src="./docs/assets/vn-travel-logo-light.svg" alt="VN.TRAVEL — Du Lịch Việt" width="300" />
</picture>

### Full-Stack Tour Booking Platform (Mini-OTA) & RBAC / SRE Admin Portal

Full-stack Mini-OTA built with **Next.js 15 App Router**, **TypeScript**, **Prisma 6 + PostgreSQL 16**, **Upstash Redis**, and **Google Gemini AI (`@google/genai` Interactions API)** — featuring **atomic 15-minute seat holds preventing overselling**, **HMAC-SHA256 Signed Payment Webhooks**, and **defense-in-depth security**.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel_(sin1)-1E6078?style=for-the-badge&logo=vercel&logoColor=white)](https://travel-vn-kappa.vercel.app)
[![CI/CD](https://img.shields.io/github/actions/workflow/status/giakiet22102006/TravelVN/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI%2FCD)](https://github.com/giakiet22102006/TravelVN/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/Tests-141_Vitest_%2B_129_API_E2E_%2B_Playwright-133847?style=for-the-badge&logo=vitest&logoColor=white)](#5-local-development-testing--benchmarks)
[![Release](https://img.shields.io/github/v/release/giakiet22102006/TravelVN?style=for-the-badge&color=BA4B2D)](https://github.com/giakiet22102006/TravelVN/releases)

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-AI-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-eab308?style=flat-square)](./LICENSE)

[**Live Demo**](https://travel-vn-kappa.vercel.app) &nbsp;|&nbsp; [**UI Showcase**](#1-ui-showcase) &nbsp;|&nbsp; [**Architecture**](#2-system-architecture) &nbsp;|&nbsp; [**Core Engineering**](#3-engineering--security-highlights) &nbsp;|&nbsp; [**Quick Start**](#4-quick-start-with-docker-compose-recommended) &nbsp;|&nbsp; [**Reviewer Guide**](./docs/REVIEWER_GUIDE.md)

</div>

---

> [!IMPORTANT]
> **For Technical Reviewers:** Start at **[`docs/REVIEWER_GUIDE.md`](./docs/REVIEWER_GUIDE.md)** for a 1-minute Docker setup guide, 4-portal architecture map, seat-hold & late-payment sequence diagrams, and a 10-minute review checklist.
> - **System Specifications (19 models, 85 API routes):** [`docs/SPECIFICATIONS.md`](./docs/SPECIFICATIONS.md) · **OpenAPI 3.0.3:** [`openapi.json`](./openapi.json)
> - **12 Architectural Decision Records (ADRs):** [`docs/DECISIONS.md`](./docs/DECISIONS.md) · **PostgreSQL Benchmarks:** [`docs/PERFORMANCE.md`](./docs/PERFORMANCE.md) · **Agent Context:** [`/llms.txt`](./public/llms.txt)

---

## 1. UI Showcase

<p align="center">
  <img src="./docs/screenshots/05-member-splash.png" alt="VN.TRAVEL member entrance curtain with sculpted 3B emblem over coastal-teal Ha Long Bay mist" width="100%" />
  <br />
  <sub><b>Member Entrance Curtain</b> — Sculpted <code>VN.TRAVEL</code> Brand Mark &amp; GPU-Composited Coastal-Teal Ha Long Bay Splash</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="./docs/screenshots/01-homepage.png" alt="TravelVN homepage with 4-item Mega-Menu header and itinerary search" /></td>
    <td width="50%"><img src="./docs/screenshots/02-tours-catalog.png" alt="Tour catalog and multi-dimensional filters" /></td>
  </tr>
  <tr>
    <td align="center"><b>Homepage, Mega-Menu &amp; Itinerary Search</b></td>
    <td align="center"><b>Tour Catalog &amp; Multi-Dimensional Filters</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/screenshots/03-tour-detail.png" alt="Multi-departure tour details and ticket-tier inventory" /></td>
    <td width="50%"><img src="./docs/screenshots/04-travel-news.png" alt="VN.TRAVEL travel guides and news" /></td>
  </tr>
  <tr>
    <td align="center"><b>Tour Details, Flights &amp; Seat Inventory</b></td>
    <td align="center"><b>Travel Guides &amp; Editorial News</b></td>
  </tr>
</table>

---

## 2. System Architecture

```mermaid
flowchart TB
    Client["Browser / Mobile / AI Agent"] --> Edge["Next.js Edge Middleware<br/>Per-Request Nonce CSP · Sec-Fetch-Site/Origin CSRF · X-Request-Id · Admin Guard"]
    Edge --> RL["Distributed Rate Limit<br/>Upstash Redis Atomic Pipeline (IPv6 /64) + In-Memory Fallback"]

    RL --> Store["Storefront & Checkout<br/>/tours · /checkout · /account · /orders/voucher"]
    RL --> Admin["RBAC Admin Portal<br/>Tours · Departures · Coupons · Orders · Audit Logs"]
    RL --> Webhook["Signed Payment Webhook<br/>HMAC-SHA256 · Idempotent eventId · FOR UPDATE"]
    RL --> AI["Gemini AI Assistant<br/>Tool Calling + Heuristic NLP · Review Moderation"]

    Store & Admin & Webhook --> DB[("PostgreSQL 16 (Prisma 6)<br/>19 Models · Versioned Migrations · Atomic Seat Hold")]
    Store & Admin --> Cron["Cron & Lazy Expiration<br/>Auto-release 15-min Seat Hold (/api/cron/expire-orders)"]
    Store --> Mail["Resend Transactional Email"]
    AI --> Gemini["Google Gemini API"]
    Edge -.-> Obs["SRE Observability<br/>/api/healthz · /api/health · Optional @sentry/nextjs · SIGTERM Drain"]
```

---

## 3. Engineering & Security Highlights

- **Multi-Departure Inventory & Atomic 15-Minute Seat Holds (`src/lib/order-holds.ts`):**
  - Clean separation between `Tour` and `TourDeparture` (multiple departure dates, outbound/return flight numbers, single-room supplements, per-tier Adult / Child / Infant seat stock).
  - Atomic conditional decrement (**`updateMany` with `gte` guard**) eliminates overselling and TOCTOU race conditions; expired holds auto-release after 15 minutes via **Just-in-Time lazy expiration** paired with Cron (`/api/cron/expire-orders`).
- **Idempotent Signed Payment Webhooks & Late Payments (`src/lib/payment-webhook.ts`):**
  - **HMAC-SHA256** signature verification (`crypto.timingSafeEqual`) with duplicate replay protection via `PaymentWebhookLog.eventId @unique`.
  - Uses **pessimistic row-level locking (`SELECT ... FOR UPDATE`)** to safely handle **late webhooks** after hold expiration: either atomically re-acquires seats (`LATE_PAID_REAPPROVED`), or cleanly rolls back and flags `REFUND_REQUIRED` (`LATE_PAID_REFUND_REQUIRED`) for Admin refund processing without ever drifting inventory.
- **Defense-in-Depth Security & Centralized Auditing (`src/middleware.ts`, `src/lib/jwt.ts`, `src/lib/rate-limit.ts`, `src/lib/audit.ts`):**
  - **Cryptographic JWT Separation & Dual Revocation:** Separate signing secrets `ADMIN_JWT_SECRET` vs `JWT_SECRET` (`HS256`, `HttpOnly`, `SameSite=Lax`), instant global session invalidation via `tokenVersion` (`/logout-all`) and `pwdSig` (on password change/reset).
  - **Edge CSRF & Per-Request Nonce CSP:** Blocks cross-site API mutations (`403`) via `Sec-Fetch-Site` + `Origin`; dynamic per-request Nonce CSP (`script-src 'self' 'nonce-...' 'strict-dynamic'`), end-to-end `X-Request-Id` tracing, and `X-Robots-Tag: noindex, nofollow` on `/admin*`.
  - **Distributed Rate Limiting & Upload Hardening:** Upstash Redis REST atomic pipeline (`INCR` + `PEXPIRE NX` + `PTTL`, `2000ms` timeout), **IPv6 `/64`** normalization, `4MB` upload cap with binary Magic-Bytes inspection (blocking SVG/HTML), fail-safe `AuditLog`, and structured JSON logging with secret redaction. *(See [`SECURITY.md`](./SECURITY.md))*
- **Loyalty Ledger, DB Coupons & Gemini AI (`src/lib/loyalty.ts`, `src/lib/coupons-service.ts`, `src/lib/ai/`):**
  - Immutable `LoyaltyTransaction` ledger (`@@unique([userId, orderId, type])`), `BRONZE` / `SILVER` / `GOLD` tiers, DB-backed `Coupon` with Admin CRUD, Saved Travelers, Wishlist, and Zero-Hijack Guest Order Claim.
  - **`@google/genai` Interactions API + SSE Streaming** with fast model fallback chain → Heuristic NLP, automated review moderation, and denormalized `ratingAvg` / `reviewCount` / `aiReviewSummary` on `Tour`.
- **Brand Craft, Navigation & 60fps Member Experience (`src/components/brand/`, `src/components/client/header/`, `src/components/client/splash/`):**
  - Sculpted coastal `V` & dawn compass-star brand mark reused across client/admin headers, `icon.svg`, `apple-icon`, and dynamic OpenGraph cards; streamlined 4-item desktop navigation with a 2-column Tours Mega-Menu and CSP-safe `SafeAvatar` (`https://*.googleusercontent.com`).
  - Native `<dialog>` post-login **Member Splash Curtain** backed by a pre-decoded coastal-teal Ha Long Bay WebP and GPU-composited `clip-path`/`transform` animations (~14ms open latency, zero layout shift).
- **SRE Observability, Automated Testing & DevOps:**
  - **Split Health Probes:** `GET /api/healthz` (Liveness, zero DB I/O) & `GET /api/health` (Readiness + PostgreSQL latency), paired with `scripts/docker-entrypoint.mjs` catching `SIGTERM` → `503` draining → clean exit code `0`.
  - **Multi-Layer Testing & Benchmarks:** **141 Vitest unit tests** (9 suites) with V8 Coverage, **129-case 5-Tier Opaque-Box API E2E** (`scripts/e2e/run-all.mjs`), **Playwright browser E2E** (Desktop + Mobile Chrome), and PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` benchmarks (`scripts/benchmark.ts`).

---

## 4. Quick Start with Docker Compose (Recommended)

```bash
git clone https://github.com/giakiet22102006/TravelVN.git
cd TravelVN
cp .env.example .env

# Start PostgreSQL 16 + Next.js 15 Standalone App
docker compose up -d --build

# Run versioned migrations & seed sample data
docker compose exec app npx prisma migrate deploy
docker compose exec app npx tsx prisma/seed.ts

# Verify Liveness & Readiness probes
curl -s http://localhost:3000/api/healthz
curl -s http://localhost:3000/api/health
```

---

## 5. Local Development, Testing & Benchmarks

### Prerequisites
- **Node.js** `>= 20.0.0` (LTS)
- **PostgreSQL 16** (Local Docker Compose or Neon Serverless)

### Setup & Commands

```bash
npm install
cp .env.example .env

# 1. Apply versioned migrations & seed sample data
npm run db:migrate:deploy
npm run db:seed

# 2. Start development server
npm run dev

# 3. TypeScript check, ESLint (0 warnings) & Unit Tests (141 Vitest + V8 Coverage)
npx tsc --noEmit
npm run lint:ci
npm run test:coverage

# 4. Run 5-Tier API E2E Suite (129 checks; requires server running on localhost:3000)
npm run test:e2e:api

# 5. Run Playwright Browser E2E (4 specs / Desktop + Mobile Chrome)
npm run test:e2e:browser

# 6. Run PostgreSQL EXPLAIN (ANALYZE, BUFFERS) Benchmark (local/disposable DB only)
npm run benchmark
# Or directly:
npx tsx scripts/benchmark.ts --scale=medium
```

---

## 6. Project Structure

```text
TravelVN/
├── .github/workflows/ci.yml    # 5-Job SRE CI/CD (lint/tsc/audit/coverage -> API E2E -> Playwright -> Docker smoke -> Deploy)
├── docs/                       # Engineering Docs Suite (REVIEWER_GUIDE, SPECIFICATIONS, DECISIONS, PERFORMANCE, assets/, screenshots/)
├── prisma/
│   ├── schema.prisma           # 19 models (Tour, TourDeparture, Order, Coupon, Loyalty, WebhookLog, AuditLog...)
│   ├── migrations/             # Versioned SQL migrations (prisma migrate deploy)
│   └── seed.ts                 # Seeds catalog, multi-departures, RBAC roles, coupons, reviews, news
├── public/
│   └── llms.txt                # AI-agent discovery summary
├── scripts/
│   ├── benchmark.ts            # Safe PostgreSQL EXPLAIN (ANALYZE, BUFFERS) benchmark (6 core OTA queries)
│   ├── docker-entrypoint.mjs   # Graceful SIGTERM drain -> Exit 0 wrapper for standalone server.js
│   └── e2e/                    # 5-Tier Opaque-Box API E2E Suite (129 checks)
├── tests/                      # Unit tests (OTP, JWT, CSRF, rate-limit, audit, logger, webhook, loyalty, coupons)
├── src/
│   ├── app/
│   │   ├── (client)/           # Storefront, /tours, /checkout, /account/*, /news/*, /orders/[code]/voucher
│   │   ├── (admin)/admin/      # Admin Dashboard, Departures, Coupons, Audit Logs & RBAC modules
│   │   └── api/                # 85 Route Handlers (/api/client/*, /api/admin/*, /api/webhooks/*, /api/cron/*, /api/health*)
│   ├── components/             # Separated brand/, client/ (header, splash, account) and admin/ UI components
│   ├── lib/                    # Core domain services (order-holds, payment-webhook, loyalty, audit, rate-limit, ai...)
│   ├── instrumentation.ts      # Optional dynamic @sentry/nextjs + SIGTERM draining hook
│   └── middleware.ts           # Edge Nonce CSP + Origin/Sec-Fetch-Site CSRF + X-Request-Id + Admin guard
├── SECURITY.md                 # Security policy & vulnerability disclosure process
├── LICENSE                     # MIT License
├── Dockerfile                  # Multi-stage standalone build (non-root nextjs + /api/healthz HEALTHCHECK)
├── docker-compose.yml          # Local PostgreSQL 16 + App stack with healthchecks
├── next.config.mjs             # Security headers, /uploads sandbox CSP & optional Sentry wrapper
├── openapi.json                # OpenAPI 3.0.3 spec synced 100% with 85 API route handlers
└── vercel.json                 # Region sin1 pinning + cron jobs
```

---

## 7. Demo Accounts (After Seeding)

| Role | Login Path | Credentials | Notes |
| :--- | :--- | :--- | :--- |
| **Admin** | `/admin/account/login` | `levana@gmail.com` / `Admin@123` | Or `admin@vntravel.com` / `Admin@123` |
| **Customer** | `/login` | `levana@gmail.com` / `Admin@123` | Or sign in via Google OAuth / OAuth Sandbox (`minhanh.google@gmail.com`) |

---

## 8. Author

<div align="center">

**Nguyễn Gia Kiệt** ([@giakiet22102006](https://github.com/giakiet22102006))

Architecture & Full-Stack Engineering (Next.js App Router, PostgreSQL/Prisma, Concurrency & Payment Webhooks, Security, AI & DevOps SRE).

Licensed under the [MIT License](./LICENSE)

</div>
