# TravelVN (`VN.TRAVEL`) — Nền Tảng Đặt Tour Du Lịch (Mini-OTA) & Cổng Quản Trị RBAC

[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg?logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748.svg?logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1.svg?logo=postgresql)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4.svg?logo=tailwindcss)](https://tailwindcss.com/)
[![Gemini AI](https://img.shields.io/badge/AI-Google%20Gemini-8E75B2.svg)](https://ai.google.dev/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel%20(sin1)-brightgreen.svg)](https://travel-vn-kappa.vercel.app)

**TravelVN (`VN.TRAVEL`)** là nền tảng thương mại điện tử đặt tour du lịch trực tuyến (Mini-OTA) kết hợp cổng quản trị RBAC & SRE chuyên biệt, xây dựng full-stack trên **Next.js 15 App Router**, **Prisma 6 + PostgreSQL 16 (Versioned Migrations)**, **Upstash Redis Rate Limiting**, **Google OAuth 2.0**, **Resend Transactional Email**, **Optional `@sentry/nextjs`** và **Google Gemini AI (Tool Calling)**.

- **Live Production (Vercel `sin1`):** https://travel-vn-kappa.vercel.app
- **Source Repository:** https://github.com/giakiet22102006/TravelVN
- **API Specification (OpenAPI 3.0.3 — 85 routes):** [`openapi.json`](./openapi.json)
- **AI Agent Discovery:** [`public/llms.txt`](./public/llms.txt) (`/llms.txt`)

### Bộ Tài Liệu Kỹ Thuật (Engineering Docs Suite)

| Tài liệu | Nội dung chính |
| --- | --- |
| [**Reviewer Guide**](./docs/REVIEWER_GUIDE.md) | Khởi chạy Docker Compose trong 1 phút, sơ đồ 4 cổng người dùng, Sequence Diagram giữ chỗ & thanh toán muộn, checklist đánh giá 10 phút. |
| [**System Specifications**](./docs/SPECIFICATIONS.md) | Tech Stack, đặc tả 19 Prisma models, ma trận 85 API Route Handlers, pipeline bảo mật đa tầng, cache tags & SRE probes. |
| [**Architectural Decisions (12 ADRs)**](./docs/DECISIONS.md) | 12 quyết định kiến trúc cốt lõi và phân tích trade-off thực chiến. |
| [**Performance & DB Benchmark**](./docs/PERFORMANCE.md) | Benchmark PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)`, ma trận index toàn bộ 19 models, bundle budget (~103 kB) & Neon connection pooling. |

---

## 1. Điểm Nhấn Kỹ Thuật (Engineering Highlights)

- **Multi-Departure Inventory & 15-Min Atomic Seat Hold (`src/lib/order-holds.ts`):**
  - Tách riêng `Tour` và `TourDeparture` (nhiều ngày khởi hành, mã chuyến bay đi/về, phụ thu phòng đơn, tồn chỗ tách nhóm Người lớn / Trẻ em / Em bé).
  - Trừ chỗ nguyên tử (**atomic conditional `updateMany` với `gte`**) chống oversell / TOCTOU race condition; tự động nhả chỗ sau 15 phút bằng **Just-in-Time lazy expiration** kết hợp Cron (`/api/cron/expire-orders`).
- **Idempotent Signed Payment Webhook & Late-Payment Compensation (`src/lib/payment-webhook.ts`):**
  - Xác thực chữ ký **HMAC-SHA256** (`crypto.timingSafeEqual`) và chống xử lý trùng bằng `PaymentWebhookLog.eventId @unique`.
  - Dùng **pessimistic row-level lock (`SELECT ... FOR UPDATE`)** xử lý cả tình huống **thanh toán muộn (late webhook)**: tự động thử giữ lại chỗ (`LATE_PAID_REAPPROVED`), hoặc rollback sạch và gắn cờ `REFUND_REQUIRED` (`LATE_PAID_REFUND_REQUIRED`) cho Admin hoàn tiền mà không bao giờ lệch tồn kho.
- **Defense-in-Depth Security & Centralized Audit (`src/middleware.ts`, `src/lib/jwt.ts`, `src/lib/rate-limit.ts`, `src/lib/audit.ts`):**
  - **Cryptographic JWT Separation & Dual Revocation:** Tách khóa ký `ADMIN_JWT_SECRET` vs `JWT_SECRET` (`HS256`, `HttpOnly`, `SameSite=Lax`), thu hồi phiên tức thì trên mọi thiết bị qua `tokenVersion` (`/logout-all`) và `pwdSig` (đổi/đặt lại mật khẩu).
  - **Edge CSRF & Nonce CSP:** Chặn `403` cross-site API mutations bằng `Sec-Fetch-Site` + `Origin` validation; sinh Per-Request Nonce CSP (`script-src 'self' 'nonce-...' 'strict-dynamic'`), kèm `X-Request-Id` xuyên suốt và `X-Robots-Tag: noindex, nofollow` cho `/admin*`.
  - **Distributed Rate Limiting:** Upstash Redis REST single-pipeline atomic `INCR` + `PEXPIRE NX` + `PTTL` (timeout `2000ms`), chuẩn hóa **IPv6 `/64`** chống xoay hậu tố, tự động fail-open fallback về bounded in-memory sliding window.
  - **Upload Hardening & Secret Redaction:** Single source of truth `4MB` (`src/lib/upload-limits.ts`) dưới ngưỡng `4.5MB` của Vercel + kiểm tra Magic Bytes (chặn SVG/HTML); Fail-safe `AuditLog` + Structured JSON Logger tự động redact mật khẩu/token/URL credentials.
- **Member Retention, DB Coupons & Gemini AI (`src/lib/loyalty.ts`, `src/lib/coupons-service.ts`, `src/lib/ai/`):**
  - Sổ cái điểm thưởng bất biến `LoyaltyTransaction` (`@@unique([userId, orderId, type])`), hạng thành viên `BRONZE` / `SILVER` / `GOLD`, DB-backed `Coupon` với Admin CRUD, Saved Travelers, Wishlist, Zero-Hijack Guest Order Claim.
  - **Gemini Tool Calling Fallback Chain → Heuristic NLP**, tự động kiểm duyệt review và denormalize `ratingAvg` / `reviewCount` / `aiReviewSummary` lên bảng `Tour`.
- **SRE Observability, Testing & DevOps:**
  - **Split Health Probes:** `GET /api/healthz` (Liveness, zero DB I/O) & `GET /api/health` (Readiness + PostgreSQL latency), phối hợp `scripts/docker-entrypoint.mjs` bắt `SIGTERM` → draining `503` → thoát sạch mã `0`.
  - **Optional `@sentry/nextjs`:** Dynamic import chỉ khi có `SENTRY_DSN`, tắt PII mặc định và lọc header/cookie/URL qua `beforeSend`.
  - **Multi-Layer Testing & Benchmark:** Vitest unit tests & coverage, 129-case 5-Tier Opaque-Box API E2E (`scripts/e2e/run-all.mjs`), Playwright browser E2E, và PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` benchmark (`scripts/benchmark.ts`).

---

## 2. Khởi Chạy Nhanh Với Docker Compose (Khuyến Nghị)

```bash
git clone https://github.com/giakiet22102006/TravelVN.git
cd TravelVN
cp .env.example .env

# Khởi chạy PostgreSQL 16 + Next.js 15 Standalone App
docker compose up -d --build

# Chạy versioned migrations & nạp dữ liệu mẫu
docker compose exec app npx prisma migrate deploy
docker compose exec app npx tsx prisma/seed.ts

# Kiểm tra Liveness & Readiness
curl -s http://localhost:3000/api/healthz
curl -s http://localhost:3000/api/health
```

---

## 3. Phát Triển Cục Bộ, Kiểm Thử & Benchmark

### Yêu cầu môi trường
- **Node.js** `>= 20.0.0` (LTS)
- **PostgreSQL 16** (Docker Compose local hoặc Neon Serverless)

### Cài đặt & Chạy lệnh

```bash
npm install
cp .env.example .env

# 1. Áp dụng versioned migrations & seed dữ liệu mẫu
npm run db:migrate:deploy
npm run db:seed

# 2. Chạy Development server
npm run dev

# 3. Kiểm tra TypeScript, ESLint (0 warnings) & Unit Tests (130 Vitest + V8 Coverage)
npx tsc --noEmit
npm run lint:ci
npm run test:coverage

# 4. Chạy 5-Tier API E2E Suite (129 checks, yêu cầu server chạy ở localhost:3000)
npm run test:e2e:api

# 5. Chạy Playwright Browser E2E (4 specs / Desktop + Mobile Chrome)
npm run test:e2e:browser

# 6. Chạy PostgreSQL EXPLAIN (ANALYZE, BUFFERS) Benchmark (chỉ chạy trên local/disposable DB)
npm run benchmark
# Hoặc chạy trực tiếp:
npx tsx scripts/benchmark.ts --scale=medium
```

---

## 4. Cấu Trúc Thư Mục Dự Án

```text
TravelVN/
├── .github/workflows/ci.yml    # 5-Job SRE CI/CD (lint/tsc/audit/coverage -> API E2E -> Playwright -> Docker smoke -> Deploy)
├── docs/                       # Engineering Docs Suite (REVIEWER_GUIDE, SPECIFICATIONS, DECISIONS, PERFORMANCE)
├── prisma/
│   ├── schema.prisma           # 19 models (Tour, TourDeparture, Order, Coupon, Loyalty, WebhookLog, AuditLog...)
│   ├── migrations/             # Versioned SQL migrations (prisma migrate deploy)
│   └── seed.ts                 # Seed catalog, multi-departures, RBAC roles, coupons, reviews, news
├── public/
│   └── llms.txt                # AI-agent discovery summary
├── scripts/
│   ├── benchmark.ts            # Safe PostgreSQL EXPLAIN (ANALYZE, BUFFERS) benchmark (6 core OTA queries)
│   ├── docker-entrypoint.mjs   # Graceful SIGTERM drain -> Exit 0 wrapper cho standalone server.js
│   └── e2e/                    # 5-Tier Opaque-Box API E2E Suite (129 checks)
├── tests/                      # Unit tests (OTP, JWT, CSRF, rate-limit, audit, logger, webhook, loyalty, coupons)
├── src/
│   ├── app/
│   │   ├── (client)/           # Storefront, /tours, /checkout, /account/*, /news/*, /orders/[code]/voucher
│   │   ├── (admin)/admin/      # Admin Dashboard, Departures, Coupons, Audit Logs & RBAC modules
│   │   └── api/                # 85 Route Handlers (/api/client/*, /api/admin/*, /api/webhooks/*, /api/cron/*, /api/health*)
│   ├── components/             # UI components tách biệt client/ và admin/
│   ├── lib/                    # Core domain services (order-holds, payment-webhook, loyalty, audit, rate-limit, ai...)
│   ├── instrumentation.ts      # Optional dynamic @sentry/nextjs + SIGTERM draining hook
│   └── middleware.ts           # Edge Nonce CSP + Origin/Sec-Fetch-Site CSRF + X-Request-Id + Admin guard
├── Dockerfile                  # Multi-stage standalone build (non-root nextjs + /api/healthz HEALTHCHECK)
├── docker-compose.yml          # Local PostgreSQL 16 + App stack với healthcheck
├── next.config.mjs             # Security headers, /uploads sandbox CSP & optional Sentry wrapper
├── openapi.json                # Đặc tả OpenAPI 3.0.3 đồng bộ 100% với 85 API route handlers
└── vercel.json                 # Pin region sin1 + cron jobs
```

---

## 5. Tài Khoản Demo (Sau Khi Seed)

- **Admin (`/admin/account/login`):** `levana@gmail.com` / `Admin@123` (hoặc `admin@vntravel.com` / `Admin@123`)
- **Khách hàng (`/login`):** `levana@gmail.com` / `Admin@123` hoặc đăng nhập nhanh qua **Google OAuth / OAuth Sandbox** (`minhanh.google@gmail.com`)
