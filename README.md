<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/vn-travel-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/vn-travel-logo-light.svg" />
  <img src="./docs/assets/vn-travel-logo-light.svg" alt="VN.TRAVEL — Du Lịch Việt" width="300" />
</picture>

### Nền Tảng Đặt Tour Du Lịch Trực Tuyến (Mini-OTA) & Cổng Quản Trị RBAC / SRE

Hệ thống Mini-OTA full-stack xây dựng với **Next.js 15 App Router**, **TypeScript**, **Prisma 6 + PostgreSQL 16**, **Upstash Redis** và **Google Gemini AI (`@google/genai` Interactions API)** — nổi bật với cơ chế **giữ chỗ nguyên tử 15 phút chống bán quá chỗ (anti-oversell)**, **Payment Webhook ký số HMAC-SHA256** và **kiến trúc phòng thủ đa tầng (defense-in-depth)**.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel_(sin1)-1E6078?style=for-the-badge&logo=vercel&logoColor=white)](https://travel-vn-kappa.vercel.app)
[![CI/CD](https://img.shields.io/github/actions/workflow/status/giakiet22102006/TravelVN/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI%2FCD)](https://github.com/giakiet22102006/TravelVN/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/Tests-154_Vitest_%2B_129_API_E2E_%2B_Playwright-133847?style=for-the-badge&logo=vitest&logoColor=white)](#kiem-thu-benchmark)
[![Release](https://img.shields.io/github/v/release/giakiet22102006/TravelVN?style=for-the-badge&color=BA4B2D)](https://github.com/giakiet22102006/TravelVN/releases)

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-AI-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-eab308?style=flat-square)](./LICENSE)

[**Live Demo**](https://travel-vn-kappa.vercel.app) &nbsp;|&nbsp; [**Giao Diện**](#giao-dien-minh-hoa) &nbsp;|&nbsp; [**Kiến Trúc**](#kien-truc-he-thong) &nbsp;|&nbsp; [**Kỹ Thuật Cốt Lõi**](#ky-thuat-bao-mat) &nbsp;|&nbsp; [**Chạy Nhanh**](#chay-nhanh-docker) &nbsp;|&nbsp; [**Hướng Dẫn Đánh Giá**](./docs/REVIEWER_GUIDE.md)

</div>

---

> [!IMPORTANT]
> **Dành cho Nhà tuyển dụng / Kỹ sư đánh giá:** Bắt đầu tại **[`docs/REVIEWER_GUIDE.md`](./docs/REVIEWER_GUIDE.md)** để chạy thử trong **1 phút** với Docker Compose, xem sơ đồ 4 cổng kiến trúc, sequence diagram giữ chỗ & thanh toán muộn, cùng checklist kiểm chứng trong 10 phút.
> - **Đặc tả Hệ thống (19 models, 85 API routes):** [`docs/SPECIFICATIONS.md`](./docs/SPECIFICATIONS.md) · **OpenAPI 3.0.3:** [`openapi.json`](./openapi.json)
> - **12 Quyết định Kiến trúc (ADRs):** [`docs/DECISIONS.md`](./docs/DECISIONS.md) · **Benchmark PostgreSQL:** [`docs/PERFORMANCE.md`](./docs/PERFORMANCE.md) · **Agent Context:** [`/llms.txt`](./public/llms.txt)

---

<a id="giao-dien-minh-hoa"></a>

## 1. Giao Diện Minh Họa

<p align="center">
  <img src="./docs/screenshots/05-member-splash.png" alt="Màn hình chào mừng thành viên VN.TRAVEL với logo 3B và nền sương sớm Vịnh Hạ Long tông Coastal Teal" width="100%" />
  <br />
  <sub><b>Màn Hình Chào Mừng Thành Viên</b> — Biểu trưng <code>VN.TRAVEL</code> &amp; Màn Rèm Vịnh Hạ Long Tông Coastal Teal (GPU-Composited 60fps)</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="./docs/screenshots/01-homepage.png" alt="Trang chủ TravelVN với thanh điều hướng Mega-Menu 4 mục và tìm kiếm hành trình" /></td>
    <td width="50%"><img src="./docs/screenshots/02-tours-catalog.png" alt="Danh mục Tour và bộ lọc đa chiều" /></td>
  </tr>
  <tr>
    <td align="center"><b>Trang Chủ, Mega-Menu &amp; Tìm Kiếm Hành Trình</b></td>
    <td align="center"><b>Danh Mục Tour &amp; Bộ Lọc Đa Chiều</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/screenshots/03-tour-detail.png" alt="Chi tiết tour đa lịch khởi hành, chuyến bay và tồn chỗ theo hạng vé" /></td>
    <td width="50%"><img src="./docs/screenshots/04-travel-news.png" alt="Cẩm nang và tin tức du lịch VN.TRAVEL" /></td>
  </tr>
  <tr>
    <td align="center"><b>Chi Tiết Tour, Chuyến Bay &amp; Tồn Chỗ Theo Hạng Vé</b></td>
    <td align="center"><b>Cẩm Nang &amp; Tin Tức Du Lịch</b></td>
  </tr>
</table>

---

<a id="kien-truc-he-thong"></a>

## 2. Kiến Trúc Hệ Thống

```mermaid
flowchart TB
    Client["Trình duyệt / Di động / AI Agent"] --> Edge["Next.js Edge Middleware<br/>Per-Request Nonce CSP · Sec-Fetch-Site/Origin CSRF · X-Request-Id · Admin Guard"]
    Edge --> RL["Rate Limit Phân Tán<br/>Upstash Redis Atomic Pipeline (IPv6 /64) + In-Memory Fallback"]

    RL --> Store["Storefront & Thanh Toán<br/>/tours · /checkout · /account · /orders/voucher"]
    RL --> Admin["Cổng Quản Trị RBAC<br/>Tours · Departures · Coupons · Orders · Audit Logs"]
    RL --> Webhook["Payment Webhook Ký Số<br/>HMAC-SHA256 · Idempotent eventId · FOR UPDATE"]
    RL --> AI["Trợ Lý Gemini AI<br/>Interactions API (SSE) · Tool Calling · Heuristic NLP"]

    Store & Admin & Webhook --> DB[("PostgreSQL 16 (Prisma 6)<br/>19 Models · Versioned Migrations · Atomic Seat Hold")]
    Store & Admin --> Cron["Cron & Lazy Expiration<br/>Tự nhả chỗ sau 15 phút (/api/cron/expire-orders)"]
    Store --> Mail["Email Giao Dịch (Resend)"]
    AI --> Gemini["Google Gemini API"]
    Edge -.-> Obs["Giám Sát SRE<br/>/api/healthz · /api/health · Optional @sentry/nextjs · SIGTERM Drain"]
```

---

<a id="ky-thuat-bao-mat"></a>

## 3. Điểm Nhấn Kỹ Thuật & Bảo Mật

- **Quản Lý Tồn Chỗ Đa Lịch Khởi Hành & Giữ Chỗ Nguyên Tử 15 Phút (`src/lib/order-holds.ts`):**
  - Tách bạch `Tour` và `TourDeparture` (nhiều ngày khởi hành, mã chuyến bay đi/về, phụ thu phòng đơn, tồn chỗ tách riêng theo hạng vé Người lớn / Trẻ em / Em bé).
  - Trừ chỗ có điều kiện nguyên tử (**`updateMany` với guard `gte`**) triệt tiêu hoàn toàn lỗi bán quá chỗ (oversell) và race condition TOCTOU; đơn quá 15 phút chưa thanh toán được nhả chỗ tự động bằng cơ chế **Just-in-Time lazy expiration** kết hợp Cron (`/api/cron/expire-orders`).
- **Payment Webhook Ký Số Idempotent & Xử Lý Thanh Toán Muộn (`src/lib/payment-webhook.ts`):**
  - Xác thực chữ ký **HMAC-SHA256** (`crypto.timingSafeEqual`) và chống xử lý lặp qua khóa duy nhất `PaymentWebhookLog.eventId @unique`.
  - Áp dụng **khóa dòng bi quan (`SELECT ... FOR UPDATE`)** để xử lý an toàn trường hợp **chuyển khoản muộn** sau khi đơn đã hết hạn giữ chỗ: tự động giữ lại chỗ nếu còn (`LATE_PAID_REAPPROVED`), hoặc rollback sạch và gắn cờ `REFUND_REQUIRED` (`LATE_PAID_REFUND_REQUIRED`) để Admin hoàn tiền mà không bao giờ lệch tồn kho.
- **Phòng Thủ Đa Tầng & Kiểm Toán Tập Trung (`src/middleware.ts`, `src/lib/jwt.ts`, `src/lib/rate-limit.ts`, `src/lib/audit.ts`):**
  - **Tách Khóa Ký JWT & Thu Hồi Phiên Tức Thì:** Tách riêng `ADMIN_JWT_SECRET` và `JWT_SECRET` (`HS256`, `HttpOnly`, `SameSite=Lax`), hỗ trợ đăng xuất toàn thiết bị ngay lập tức qua `tokenVersion` (`/logout-all`) và `pwdSig` khi đổi/đặt lại mật khẩu.
  - **Edge CSRF & Per-Request Nonce CSP:** Chặn request ghi cross-site (`403`) bằng kiểm tra `Sec-Fetch-Site` + `Origin`; sinh Nonce CSP động cho từng request (`script-src 'self' 'nonce-...' 'strict-dynamic'`), truy vết `X-Request-Id` xuyên suốt và gắn `X-Robots-Tag: noindex, nofollow` cho `/admin*`.
  - **Rate Limiting Phân Tán & Bảo Mật Upload:** Upstash Redis REST atomic pipeline (`INCR` + `PEXPIRE NX` + `PTTL`, timeout `2000ms`), chuẩn hóa **IPv6 `/64`**, giới hạn upload `4MB` kiểm tra Magic-Bytes nhị phân (chặn SVG/HTML), `AuditLog` an toàn lỗi và structured JSON logging tự che secrets. *(Xem thêm [`SECURITY.md`](./SECURITY.md))*
- **Sổ Điểm Loyalty, Mã Giảm Giá DB & Trợ Lý Gemini AI (`src/lib/loyalty.ts`, `src/lib/coupons-service.ts`, `src/lib/ai/`):**
  - Sổ cái điểm thưởng bất biến `LoyaltyTransaction` (`@@unique([userId, orderId, type])`), 3 hạng thành viên `BRONZE` / `SILVER` / `GOLD`, bảng `Coupon` có CRUD trên Admin, Sổ hành khách đã lưu, Wishlist và Nhận đơn khách vãng lai chống chiếm đoạt (Zero-Hijack Guest Order Claim).
  - **`@google/genai` Interactions API + SSE Streaming** kèm chuỗi fallback model tốc độ cao → Heuristic NLP, tự động kiểm duyệt đánh giá và lưu sẵn `ratingAvg` / `reviewCount` / `aiReviewSummary` trên `Tour`.
- **Nhận Diện Thương Hiệu, Điều Hướng Tinh Gọn & Trải Nghiệm 60fps (`src/components/brand/`, `src/components/client/header/`, `src/components/client/splash/`):**
  - Bộ biểu trưng `VN.TRAVEL` điêu khắc chữ `V` kết hợp sao la bàn dùng thống nhất trên header Client/Admin, `icon.svg`, `apple-icon` và thẻ OpenGraph động; thanh điều hướng desktop tinh gọn còn 4 mục với Mega-Menu Tour 2 cột cùng `SafeAvatar` tương thích CSP (`https://*.googleusercontent.com`).
  - **Màn Hình Chào Mừng Thành Viên** sau đăng nhập dùng native `<dialog>`, ảnh nền Vịnh Hạ Long tông Coastal Teal WebP giải mã sẵn (`preloadSplashBackdrop`) và hoạt cảnh GPU-composited (`clip-path`/`transform`) mở trong ~14ms, không khựng khung hình.
- **Giám Sát SRE, Kiểm Thử Tự Động & DevOps:**
  - **Tách Đôi Health Probes:** `GET /api/healthz` (Liveness, không truy vấn DB) & `GET /api/health` (Readiness đo độ trễ PostgreSQL), kết hợp `scripts/docker-entrypoint.mjs` bắt tín hiệu `SIGTERM` → trả `503` draining → thoát sạch exit code `0`.
  - **Kiểm Thử Đa Tầng & Benchmark:** **154 bài Vitest unit test** (10 suites) kèm V8 Coverage, **129 ca API E2E 5 tầng** (`scripts/e2e/run-all.mjs`), **Playwright Browser E2E** (Desktop + Mobile Chrome) và benchmark PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` (`scripts/benchmark.ts`).

---

<a id="chay-nhanh-docker"></a>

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

# Kiểm tra Liveness & Readiness probes
curl -s http://localhost:3000/api/healthz
curl -s http://localhost:3000/api/health
```

---

<a id="kiem-thu-benchmark"></a>

## 5. Phát Triển Cục Bộ, Kiểm Thử & Benchmark

### Yêu Cầu Môi Trường
- **Node.js** `>= 20.0.0` (LTS)
- **PostgreSQL 16** (Docker Compose cục bộ hoặc Neon Serverless)

### Các Lệnh Cài Đặt & Kiểm Thử

```bash
npm install
cp .env.example .env

# 1. Áp dụng migrations & nạp dữ liệu mẫu
npm run db:migrate:deploy
npm run db:seed

# 2. Khởi chạy server phát triển
npm run dev

# 3. Kiểm tra TypeScript, ESLint (0 cảnh báo) & Unit Tests (154 Vitest + V8 Coverage)
npx tsc --noEmit
npm run lint:ci
npm run test:coverage

# 4. Chạy bộ API E2E 5 tầng (129 kiểm tra; yêu cầu server đang chạy tại localhost:3000)
npm run test:e2e:api

# 5. Chạy Playwright Browser E2E (4 specs / Desktop + Mobile Chrome)
npm run test:e2e:browser

# 6. Chạy Benchmark PostgreSQL EXPLAIN (ANALYZE, BUFFERS) (chỉ chạy trên DB cục bộ)
npm run benchmark
# Hoặc chạy trực tiếp:
npx tsx scripts/benchmark.ts --scale=medium
```

---

## 6. Cấu Trúc Dự Án

```text
TravelVN/
├── .github/workflows/ci.yml    # Pipeline CI/CD 5 job (lint/tsc/audit/coverage -> API E2E -> Playwright -> Docker smoke -> Deploy)
├── docs/                       # Bộ tài liệu kỹ thuật (REVIEWER_GUIDE, SPECIFICATIONS, DECISIONS, PERFORMANCE, assets/, screenshots/)
├── prisma/
│   ├── schema.prisma           # 19 models (Tour, TourDeparture, Order, Coupon, Loyalty, WebhookLog, AuditLog...)
│   ├── migrations/             # Versioned SQL migrations (prisma migrate deploy)
│   └── seed.ts                 # Dữ liệu mẫu catalog, đa lịch khởi hành, phân quyền RBAC, coupon, đánh giá, tin tức
├── public/
│   └── llms.txt                # Tóm tắt ngữ cảnh cho AI agent
├── scripts/
│   ├── benchmark.ts            # Benchmark PostgreSQL EXPLAIN (ANALYZE, BUFFERS) an toàn (6 truy vấn OTA cốt lõi)
│   ├── docker-entrypoint.mjs   # Bắt SIGTERM drain kết nối -> Exit 0 cho standalone server.js
│   └── e2e/                    # Bộ kiểm thử API E2E 5 tầng (129 checks)
├── tests/                      # Unit tests (OTP, JWT, CSRF, rate-limit, audit, logger, webhook, loyalty, coupons, splash)
├── src/
│   ├── app/
│   │   ├── (client)/           # Storefront, /tours, /checkout, /account/*, /news/*, /orders/[code]/voucher
│   │   ├── (admin)/admin/      # Admin Dashboard, Lịch khởi hành, Coupons, Audit Logs & các module RBAC
│   │   └── api/                # 85 Route Handlers (/api/client/*, /api/admin/*, /api/webhooks/*, /api/cron/*, /api/health*)
│   ├── components/             # Tách rõ brand/, client/ (header, splash, account) và admin/
│   ├── lib/                    # Dịch vụ lõi (order-holds, payment-webhook, loyalty, audit, rate-limit, ai...)
│   ├── instrumentation.ts      # Tích hợp động @sentry/nextjs (tùy chọn) + hook SIGTERM draining
│   └── middleware.ts           # Edge Nonce CSP + Origin/Sec-Fetch-Site CSRF + X-Request-Id + Admin guard
├── SECURITY.md                 # Chính sách bảo mật & quy trình báo cáo lỗ hổng
├── LICENSE                     # Giấy phép MIT
├── Dockerfile                  # Multi-stage standalone build (user non-root nextjs + /api/healthz HEALTHCHECK)
├── docker-compose.yml          # Stack PostgreSQL 16 + App cục bộ kèm healthchecks
├── next.config.mjs             # Security headers, sandbox CSP cho /uploads & wrapper Sentry tùy chọn
├── openapi.json                # Đặc tả OpenAPI 3.0.3 đồng bộ 100% với 85 API route handlers
└── vercel.json                 # Ghim region sin1 + cấu hình cron jobs
```

---

## 7. Tài Khoản Demo (Sau Khi Seed)

| Vai trò | Đường dẫn đăng nhập | Thông tin đăng nhập | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (Admin)** | `/admin/account/login` | `levana@gmail.com` / `Admin@123` | Hoặc `admin@vntravel.com` / `Admin@123` |
| **Khách hàng (Customer)** | `/login` | `levana@gmail.com` / `Admin@123` | Hoặc đăng nhập qua Google OAuth / OAuth Sandbox (`minhanh.google@gmail.com`) |

---

## 8. Tác Giả

<div align="center">

**Nguyễn Gia Kiệt** ([@giakiet22102006](https://github.com/giakiet22102006))

Kiến trúc & Kỹ thuật Full-Stack (Next.js App Router, PostgreSQL/Prisma, Xử lý Đồng thời & Payment Webhooks, Bảo mật, AI & DevOps SRE).

Phát hành theo [Giấy phép MIT](./LICENSE)

</div>
