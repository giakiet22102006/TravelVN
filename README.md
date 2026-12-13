<div align="center">

# TravelVN (`VN.TRAVEL`)

### Nền Tảng Đặt Tour Du Lịch (Mini-OTA) & Cổng Quản Trị RBAC / SRE

Full-stack Mini-OTA xây dựng với **Next.js 15 App Router**, **TypeScript**, **Prisma 6 + PostgreSQL 16**, **Upstash Redis** và **Google Gemini AI** — nổi bật với **giữ chỗ nguyên tử 15 phút chống oversell**, **Signed Payment Webhooks (HMAC-SHA256)** và **bảo mật đa tầng**.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel_(sin1)-10B981?style=for-the-badge&logo=vercel&logoColor=white)](https://travel-vn-kappa.vercel.app)
[![CI/CD](https://img.shields.io/github/actions/workflow/status/giakiet22102006/TravelVN/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI%2FCD)](https://github.com/giakiet22102006/TravelVN/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/Tests-130_Vitest_%2B_129_API_E2E_%2B_Playwright-0F766E?style=for-the-badge&logo=vitest&logoColor=white)](#5-phát-triển-cục-bộ-kiểm-thử--benchmark)

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-AI-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-eab308?style=flat-square)](./LICENSE)

[**Live Demo**](https://travel-vn-kappa.vercel.app) &nbsp;|&nbsp; [**Giao diện**](#1-giao-diện-thực-tế-ui-showcase) &nbsp;|&nbsp; [**Kiến trúc**](#2-kiến-trúc-hệ-thống) &nbsp;|&nbsp; [**Kỹ thuật lõi**](#3-điểm-nhấn-kỹ-thuật--bảo-mật) &nbsp;|&nbsp; [**Cài đặt**](#4-khởi-chạy-nhanh-với-docker-compose-khuyến-nghị) &nbsp;|&nbsp; [**Tài liệu Reviewer**](./docs/REVIEWER_GUIDE.md)

</div>

---

> [!IMPORTANT]
> **Dành cho Technical Reviewer:** Bắt đầu tại **[`docs/REVIEWER_GUIDE.md`](./docs/REVIEWER_GUIDE.md)** để xem hướng dẫn chạy Docker 1 phút, sơ đồ 4 cổng người dùng, Sequence Diagram giữ chỗ & thanh toán muộn và checklist đánh giá 10 phút.
> - **Đặc tả hệ thống (19 models, 85 API routes):** [`docs/SPECIFICATIONS.md`](./docs/SPECIFICATIONS.md) · **OpenAPI 3.0.3:** [`openapi.json`](./openapi.json)
> - **12 Quyết định kiến trúc (ADRs):** [`docs/DECISIONS.md`](./docs/DECISIONS.md) · **PostgreSQL Benchmark:** [`docs/PERFORMANCE.md`](./docs/PERFORMANCE.md) · **Agent Context:** [`/llms.txt`](./public/llms.txt)

---

## 1. Giao Diện Thực Tế (UI Showcase)

<table>
  <tr>
    <td width="50%"><img src="./docs/screenshots/01-homepage.png" alt="Trang chủ TravelVN và tìm kiếm hành trình" /></td>
    <td width="50%"><img src="./docs/screenshots/02-tours-catalog.png" alt="Danh mục tất cả tour du lịch và bộ lọc đa chiều" /></td>
  </tr>
  <tr>
    <td align="center"><b>Trang chủ & Tìm kiếm Hành trình</b></td>
    <td align="center"><b>Danh mục Tour & Bộ lọc Đa chiều</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/screenshots/03-tour-detail.png" alt="Chi tiết tour đa ngày khởi hành và tồn chỗ theo hạng vé" /></td>
    <td width="50%"><img src="./docs/screenshots/04-travel-news.png" alt="Tin tức và cẩm nang du lịch VN.TRAVEL" /></td>
  </tr>
  <tr>
    <td align="center"><b>Chi tiết Tour, Chuyến bay & Tồn chỗ theo Hạng vé</b></td>
    <td align="center"><b>Tin tức & Cẩm nang Du lịch</b></td>
  </tr>
</table>

---

## 2. Kiến Trúc Hệ Thống

```mermaid
flowchart TB
    Client["Trình duyệt / Mobile / AI Agent"] --> Edge["Next.js Edge Middleware<br/>Per-Request Nonce CSP · Sec-Fetch-Site/Origin CSRF · X-Request-Id · Admin Guard"]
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

## 3. Điểm Nhấn Kỹ Thuật & Bảo Mật

- **Multi-Departure Inventory & Giữ Chỗ Nguyên Tử 15 Phút (`src/lib/order-holds.ts`):**
  - Tách riêng `Tour` và `TourDeparture` (nhiều ngày khởi hành, mã chuyến bay đi/về, phụ thu phòng đơn, tồn chỗ tách nhóm Người lớn / Trẻ em / Em bé).
  - Trừ chỗ nguyên tử (**atomic conditional `updateMany` với `gte`**) chống oversell / TOCTOU race condition; tự động nhả chỗ sau 15 phút bằng **Just-in-Time lazy expiration** kết hợp Cron (`/api/cron/expire-orders`).
- **Idempotent Signed Payment Webhook & Thanh Toán Muộn (`src/lib/payment-webhook.ts`):**
  - Xác thực chữ ký **HMAC-SHA256** (`crypto.timingSafeEqual`) và chống xử lý lặp qua `PaymentWebhookLog.eventId @unique`.
  - Dùng **pessimistic row-level lock (`SELECT ... FOR UPDATE`)** xử lý cả tình huống **thanh toán muộn (late webhook)**: tự động thử giữ lại chỗ (`LATE_PAID_REAPPROVED`), hoặc rollback sạch và gắn cờ `REFUND_REQUIRED` (`LATE_PAID_REFUND_REQUIRED`) cho Admin hoàn tiền mà không bao giờ lệch tồn kho.
- **Bảo Mật Đa Tầng & Audit Tập Trung (`src/middleware.ts`, `src/lib/jwt.ts`, `src/lib/rate-limit.ts`, `src/lib/audit.ts`):**
  - **Cryptographic JWT Separation & Dual Revocation:** Tách khóa ký `ADMIN_JWT_SECRET` vs `JWT_SECRET` (`HS256`, `HttpOnly`, `SameSite=Lax`), thu hồi phiên tức thì trên mọi thiết bị qua `tokenVersion` (`/logout-all`) và `pwdSig` (khi đổi/đặt lại mật khẩu).
  - **Edge CSRF & Per-Request Nonce CSP:** Chặn `403` cross-site API mutations bằng `Sec-Fetch-Site` + `Origin`; sinh Nonce CSP động (`script-src 'self' 'nonce-...' 'strict-dynamic'`), kèm `X-Request-Id` xuyên suốt và `X-Robots-Tag: noindex, nofollow` cho `/admin*`.
  - **Distributed Rate Limiting & Upload Hardening:** Upstash Redis REST atomic pipeline (`INCR` + `PEXPIRE NX` + `PTTL`, timeout `2000ms`), chuẩn hóa **IPv6 `/64`**, giới hạn upload `4MB` kiểm tra Magic Bytes (chặn SVG/HTML), fail-safe `AuditLog` + Structured JSON Logger che mật khẩu/token. *(Xem thêm [`SECURITY.md`](./SECURITY.md))*
- **Loyalty, DB Coupons & Gemini AI (`src/lib/loyalty.ts`, `src/lib/coupons-service.ts`, `src/lib/ai/`):**
  - Sổ cái điểm thưởng bất biến `LoyaltyTransaction` (`@@unique([userId, orderId, type])`), hạng thành viên `BRONZE` / `SILVER` / `GOLD`, DB-backed `Coupon` với Admin CRUD, Saved Travelers, Wishlist và Zero-Hijack Guest Order Claim.
  - **Gemini Tool Calling Fallback Chain → Heuristic NLP**, tự động kiểm duyệt review và denormalize `ratingAvg` / `reviewCount` / `aiReviewSummary` lên bảng `Tour`.
- **SRE Observability, Testing & DevOps:**
  - **Split Health Probes:** `GET /api/healthz` (Liveness, zero DB I/O) & `GET /api/health` (Readiness + PostgreSQL latency), phối hợp `scripts/docker-entrypoint.mjs` bắt `SIGTERM` → draining `503` → thoát sạch mã `0`.
  - **Multi-Layer Testing & Benchmark:** **130 Vitest unit tests** + V8 Coverage, **129-case 5-Tier Opaque-Box API E2E** (`scripts/e2e/run-all.mjs`), **Playwright browser E2E** (Desktop + Mobile Chrome), và PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` benchmark (`scripts/benchmark.ts`).

---

## 4. Khởi Chạy Nhanh Với Docker Compose (Khuyến Nghị)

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

## 5. Phát Triển Cục Bộ, Kiểm Thử & Benchmark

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

## 6. Cấu Trúc Thư Mục Dự Án

```text
TravelVN/
├── .github/workflows/ci.yml    # 5-Job SRE CI/CD (lint/tsc/audit/coverage -> API E2E -> Playwright -> Docker smoke -> Deploy)
├── docs/                       # Engineering Docs Suite (REVIEWER_GUIDE, SPECIFICATIONS, DECISIONS, PERFORMANCE, screenshots/)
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
├── SECURITY.md                 # Chính sách bảo mật & quy trình báo cáo lỗ hổng
├── LICENSE                     # Giấy phép mã nguồn MIT
├── Dockerfile                  # Multi-stage standalone build (non-root nextjs + /api/healthz HEALTHCHECK)
├── docker-compose.yml          # Local PostgreSQL 16 + App stack với healthcheck
├── next.config.mjs             # Security headers, /uploads sandbox CSP & optional Sentry wrapper
├── openapi.json                # Đặc tả OpenAPI 3.0.3 đồng bộ 100% với 85 API route handlers
└── vercel.json                 # Pin region sin1 + cron jobs
```

---

## 7. Tài Khoản Demo (Sau Khi Seed)

| Vai trò | Đường dẫn | Tài khoản | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Quản trị (Admin)** | `/admin/account/login` | `levana@gmail.com` / `Admin@123` | Hoặc `admin@vntravel.com` / `Admin@123` |
| **Khách hàng (Customer)** | `/login` | `levana@gmail.com` / `Admin@123` | Hoặc đăng nhập qua Google OAuth / OAuth Sandbox (`minhanh.google@gmail.com`) |

---

## 8. Tác Giả (Author)

<div align="center">

**Nguyễn Gia Kiệt** ([@giakiet22102006](https://github.com/giakiet22102006))

Thiết kế kiến trúc & phát triển Full-stack (Next.js App Router, PostgreSQL/Prisma, Concurrency & Payment Webhooks, Security, AI & DevOps SRE).

Giấy phép mã nguồn: [MIT License](./LICENSE)

</div>
