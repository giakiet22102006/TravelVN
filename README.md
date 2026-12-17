<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/vn-travel-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/vn-travel-logo-light.svg" />
  <img src="./docs/assets/vn-travel-logo-light.svg" alt="VN.TRAVEL — TravelVN" width="280" />
</picture>

**Full-stack Mini-OTA & RBAC/SRE Admin Platform with atomic 15-minute anti-oversell seat holds, HMAC-SHA256 signed payment webhooks, and Gemini AI concierge.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel_(sin1)-1E6078?style=for-the-badge&logo=vercel&logoColor=white)](https://travel-vn-kappa.vercel.app)
[![CI/CD](https://img.shields.io/github/actions/workflow/status/giakietdev/TravelVN/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI%2FCD)](https://github.com/giakietdev/TravelVN/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/Tests-186_Vitest_%2B_133_API_E2E_%2B_4_Playwright-133847?style=for-the-badge&logo=vitest&logoColor=white)](./docs/REVIEWER_GUIDE.md)
[![Release](https://img.shields.io/github/v/release/giakietdev/TravelVN?style=for-the-badge&color=BA4B2D)](https://github.com/giakietdev/TravelVN/releases)

![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma 6](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Upstash Redis](https://img.shields.io/badge/Upstash_Redis-Rate_Limit-00E9A3?style=flat-square&logo=redis&logoColor=black)
![Gemini AI](https://img.shields.io/badge/Gemini_AI-Interactions_API-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-eab308?style=flat-square)](./LICENSE)

</div>

---

## Showcase

<table>
  <tr>
    <td width="50%"><img src="./docs/screenshots/01-homepage.png" alt="TravelVN Storefront & Mega-Menu Navigation" /></td>
    <td width="50%"><img src="./docs/screenshots/02-tours-catalog.png" alt="Multi-Filter Tour Catalog" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Storefront &amp; 4-Item Mega-Menu Search</b></sub></td>
    <td align="center"><sub><b>Multi-Dimensional Tour Catalog</b></sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/screenshots/03-tour-detail.png" alt="Multi-Departure Tour Detail & Per-Tier Stock" /></td>
    <td width="50%"><img src="./docs/screenshots/05-member-splash.png" alt="60fps GPU-Composited Coastal Teal Member Splash" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Multi-Departure Schedule &amp; Per-Tier Stock</b></sub></td>
    <td align="center"><sub><b>60fps GPU-Composited Member Entrance Splash</b></sub></td>
  </tr>
</table>

---

## Key Highlights

- **Atomic 15-Min Anti-Oversell Seat Holds:** Separates `Tour` & `TourDeparture` with conditional `updateMany` (`gte`) stock deduction, JIT lazy expiration, and scheduled cron sweeps (`/api/cron/expire-orders`).
- **HMAC-SHA256 Signed Payment Webhooks:** Constant-time signature verification (`timingSafeEqual`), `eventId @unique` idempotency, and `SELECT ... FOR UPDATE` row locking for late-payment recovery (`LATE_PAID_REAPPROVED` / `LATE_PAID_REFUND_REQUIRED`).
- **Defense-in-Depth Security:** Dual-secret HttpOnly JWTs (`tokenVersion` + `pwdSig` revocation), Edge Origin/`Sec-Fetch-Site` CSRF, per-request Nonce CSP, Upstash Redis IPv6 `/64` rate limiting, 4 MB magic-bytes uploads, and fail-safe `AuditLog`.
- **Full-Stack OTA Domain & Gemini AI:** **19 Prisma models · 85 API routes**, immutable loyalty ledger (`BRONZE`/`SILVER`/`GOLD`), DB coupons, QR e-Vouchers, and `@google/genai` Interactions API SSE concierge with Heuristic NLP fallback.
- **Verified Testing, Benchmarks & SRE:** **186 Vitest + 133 API E2E + 4 Playwright** specs (`93.6%` line coverage), **12 ADRs**, PostgreSQL `EXPLAIN ANALYZE` benchmarks, split `/api/healthz` & `/api/health` probes, and graceful `SIGTERM` drain.

---

## Verified Production Audit

Measured against the live Vercel (`sin1`) production deployment (`https://travel-vn-kappa.vercel.app`):

| Audit | Score / Result | Key Metrics |
| :--- | :--- | :--- |
| **PageSpeed Insights (Desktop)** | **`100 / 100 / 100 / 100`** | FCP `0.3s` · LCP `0.4s` · TBT `10ms` · CLS `0.004` |
| **PageSpeed Insights (Mobile)** | **`99 / 100 / 100 / 100`** | FCP `0.9s` · LCP `1.9s` · TBT `30ms` · CLS `0` |
| **MDN HTTP Observatory** | **`A+` (`125 / 100`)** | 12/12 checks — Nonce CSP, HSTS, CSRF & security headers |
| **WAVE Accessibility (WebAIM)** | **`10 / 10`** | `0` Errors · `0` Contrast Errors · `0` Alerts |
| **SEO & Social Metadata** | **`100 / 100`** | Self-referencing canonicals & route-scoped OpenGraph across public routes |
| **CI/CD & Test Coverage** | **`5 / 5` Jobs Green** | 186 Vitest (`93.6%` lines) · 133 API E2E · 4 Playwright · Docker smoke |

---

## Architecture

```mermaid
flowchart LR
    Client["Browser / Mobile / AI Agent"] --> Edge["Next.js Edge Middleware<br/>Nonce CSP · CSRF · X-Request-Id · Admin Guard"]
    Edge --> RL["Upstash Redis Rate Limiter<br/>Atomic Pipeline (IPv6 /64)"]
    RL --> Store["Storefront & Checkout<br/>15-Min Atomic Seat Hold"]
    RL --> Admin["RBAC Admin Portal<br/>Tours · Departures · Audit"]
    RL --> Webhook["Signed Payment Webhook<br/>HMAC-SHA256 · FOR UPDATE"]
    RL --> AI["Gemini AI Concierge<br/>@google/genai SSE · Tools"]
    Store & Admin & Webhook --> DB[("PostgreSQL 16 + Prisma 6<br/>19 Models · 85 APIs")]
    AI --> Gemini["Google Gemini API"]
    Edge -.-> SRE["SRE Probes & Graceful Drain<br/>/api/healthz · /api/health"]
```

---

## Quick Start

```bash
git clone https://github.com/giakietdev/TravelVN.git
cd TravelVN && cp .env.example .env

# Generate real 32+ char production secrets (required by fail-fast env boot validation)
cat <<EOF >> .env
POSTGRES_USER=travelvn
POSTGRES_PASSWORD=$(openssl rand -hex 16)
POSTGRES_DB=travelvn
JWT_SECRET=$(openssl rand -hex 32)
ADMIN_JWT_SECRET=$(openssl rand -hex 32)
PAYMENT_WEBHOOK_SECRET=$(openssl rand -hex 32)
EOF

docker compose up -d --build
docker compose --profile tools run --rm migrator
```

Open `http://localhost:3000` (Admin: `/admin/account/login` — seeded credentials in [`docs/REVIEWER_GUIDE.md`](./docs/REVIEWER_GUIDE.md)). Verify probes and the live OpenAPI spec:

```bash
curl -fsS http://localhost:3000/api/healthz
curl -fsS http://localhost:3000/api/health
curl -fsS http://localhost:3000/openapi.json | head -c 200
```

---

## Documentation Index

| Document | Description |
| :--- | :--- |
| [**Reviewer Guide**](./docs/REVIEWER_GUIDE.md) | 1-minute Docker quickstart, 4-portal diagrams, demo credentials, and 10-minute review checklist |
| [**System Specifications**](./docs/SPECIFICATIONS.md) | Tech stack, 19 Prisma models, 85 API route matrix, security pipeline, and SRE probes |
| [**Architectural Decisions (12 ADRs)**](./docs/DECISIONS.md) | Engineering trade-offs across concurrency, webhooks, JWT isolation, Redis, and Gemini AI |
| [**Performance & Benchmarks**](./docs/PERFORMANCE.md) | PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` benchmarks (`scripts/benchmark.ts`) and index matrix |
| [**OpenAPI 3.0.3**](./openapi.json) · [**Agent Context (`/llms.txt`)**](./public/llms.txt) | Machine-readable API specification and AI agent discovery guide |
| [**Security Policy**](./SECURITY.md) · [**MIT License**](./LICENSE) | Defense-in-depth summary, disclosure workflow, and licensing |

---

<div align="center">
Built by <strong>Gia Kiet</strong> (<a href="https://github.com/giakietdev">@giakietdev</a>) · <a href="./LICENSE">MIT License</a>
</div>
