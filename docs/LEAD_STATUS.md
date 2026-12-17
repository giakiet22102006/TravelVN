# TravelVN (`VN.TRAVEL`) — Project Lead Status & Backlog (SSOT)

> **Cập nhật lần cuối:** 2026-12-17
> **Baseline Commit:** `fcba0d1` → **Milestone 1 Released Commit:** `4d772f4` (`origin/main` đồng bộ, CI 5/5 XANH, Production LIVE)
> **Mục tiêu ưu tiên (North Star):** **Portfolio / Interview Showcase chuẩn Production-grade** — CI/CD trên `main` xanh 100%, reviewer chạy Docker/test mượt không lỗi, kiến trúc & bảo mật kín kẽ không hở sườn khi bị vặn phỏng vấn.

---

## 1. System Snapshot & Verified Metrics (`Milestone 1 Released — Production Live`)

| Hạng mục | Thực tế kiểm chứng | Trạng thái |
| :--- | :--- | :---: |
| **Quy mô codebase** | 55 pages (36 Admin + 19 Client), 85 API routes (+ `/openapi.json` route handler), 19 Prisma models & 9 enums, 3 versioned migrations | ✅ |
| **TypeScript / ESLint / Prisma / Audit** | `tsc --noEmit` PASS · `lint:ci` (`--max-warnings 0`) PASS · `prisma validate` PASS · `npm audit --omit=dev --audit-level=moderate` **0 vulns** | ✅ |
| **Prettier (`npm run format:check`)** | **PASS 100%** toàn repo (`All matched files use Prettier code style!`) + `.gitattributes` LF + đã gắn vào CI Job 1 | ✅ |
| **Vitest Unit & Coverage** | `12 files, 186/186 tests` PASS (**91.99%** Stmts / **82.69%** Branch / **94.77%** Funcs / **93.58%** Lines; thêm 5 unit tests CDN width clamping cho `SmartImage`) | ✅ |
| **Docker Quickstart & 5-Tier API E2E** | `docker compose up -d --build` + `migrator` (`3 migrations + seed`) + `/api/healthz` `200` + `/api/health` `db: connected` + `/openapi.json` `200` + **133/133 API E2E (822 assertions, zero stock drift)** | ✅ |
| **GitHub Actions CI & Vercel Production** | Run [`49971669907`](https://github.com/giakietdev/TravelVN/actions/runs/49971669907) **5/5 jobs XANH** (0 annotations/warnings) · Vercel `travel-d4ygntvzu` **Ready** · Live `/api/healthz` `200`, `/api/health` `200` (`db: connected`), `/openapi.json` `200` (`126,861 B`) | ✅ |

---

## 2. Active Milestone — Milestone 1: Đợt 1 — Dập lửa P0 + P1 & Vệ sinh Repo

**Trạng thái:** `DONE — Đã phát hành lên Production & xanh 5/5 CI jobs (17/17 hạng mục hoàn tất, Release Freeze Gate 5/5 PASS)`

### 2.1. Nhóm P0 — Blocker CI, Toàn vẹn Tồn kho/Tiền & Bảo mật Nghiêm trọng (7/7 DONE)

| ID | Hạng mục | Bằng chứng file / commit | Trạng thái |
| :--- | :--- | :--- | :---: |
| **P0-1** | **Cứu CI `main` đang ĐỎ (`T2-F10-05`):** Cập nhật test kiểm tra `login`/`register` gọi `@/lib/redirect-path` và verify guard trong `src/lib/redirect-path.ts` | `10a5aca` · `scripts/e2e/tiers/tier2-boundaries.mjs` | `[x]` |
| **P0-2** | **Vá bypass tồn chỗ `TourDeparture`, thao túng giá & đặt ngày quá khứ:** Cấm `departureId: null` khi tour có `TourDeparture` active; loại departure hết chỗ khỏi min price; chặn `departureDate < startOfTodayUtc`; tự dịch ngày seed/fixture | `fc7b342`, `c01947e` · `order-reservation.ts`, `departure-sync.ts`, `prisma/seed.ts`, `scripts/e2e/lib/fixtures.mjs` | `[x]` |
| **P0-3** | **Vá OAuth Pre-Hijacking + cướp đơn guest:** Chặn merge khi `emailVerified !== true` (403) / lệch `providerId` (409); xóa `password: null` + tăng `tokenVersion++` trước khi claim đơn guest trên tài khoản credentials chưa liên kết | `d66d0cd`, `22d08a2` · `src/lib/oauth.ts`, `callback/route.ts` | `[x]` |
| **P0-4** | **Đồng bộ biến môi trường Email (`RESEND_FROM_EMAIL` / `EMAIL_FROM`):** Hỗ trợ chuỗi `RESEND_FROM_EMAIL` → `EMAIL_FROM` → default, đồng bộ `.env.example` & `docker-compose.yml` | `8952a28`, `360bd05` · `src/lib/email.ts`, `.env.example`, `docker-compose.yml` | `[x]` |
| **P0-5** | **Vá lỗi "chết đói vĩnh viễn" ở Cron mời review sau tour:** Short-circuit khi thiếu Resend key, thêm cận dưới 30 ngày + cursor pagination, và khóa `updateMany` claim nguyên tử kèm rollback khi gửi lỗi | `a1a64d8` · `src/app/api/cron/lifecycle-emails/route.ts` | `[x]` |
| **P0-6** | **Hardening Payment Webhook:** Rate limit IP (`60/60s` + invalid-sig `10/5m`), giới hạn body 64 KB (`413`), fail-closed `PAYMENT_WEBHOOK_SECRET` ở production, đưa dedupe `eventId` vào trong `$transaction` sau `FOR UPDATE`, không ghi đè outcome terminal, bounded log sai chữ ký | `166e79e` · `webhooks/payment/route.ts`, `payment-webhook*.ts` | `[x]` |
| **P0-7** | **Vá cụm lỗi Coupon (`usedCount` & phạm vi giảm):** Reclaim `usedCount` (`FOR UPDATE`) khi reopen đơn hủy (Admin & Webhook), tính giảm giá theo `eligibleSubTotal` của đúng item hợp lệ, đồng bộ `countUserEligiblePaidOrders`, thêm rate limit + safe JSON guard cho `/coupons/validate` | `2222633` · `coupons-service.ts`, `order-pricing.ts`, `admin-order-update.ts`, `coupons/validate/route.ts` | `[x]` |

### 2.2. Nhóm P1 — Hardening Bảo mật, Kiến trúc & Trải nghiệm Reviewer (7/7 DONE)

| ID | Hạng mục | Bằng chứng file / commit | Trạng thái |
| :--- | :--- | :--- | :---: |
| **P1-1** | **Vá RBAC hạ quyền ngược cấp trên Roles API:** Bắt buộc `canManageRolePermissions` trên `GET`/`PUT`/`DELETE /roles/[id]` và bulk `PATCH /roles` (Fix-the-Class) | `d85d4fd` · `roles/[id]/route.ts`, `roles/route.ts` | `[x]` |
| **P1-2** | **Chặn user tự mở ẩn Review bị Admin ẩn & chống tạo trùng review:** Block sửa review `INACTIVE` (`403`), bỏ ghi đè `status: ACTIVE`, tạo PostgreSQL Partial Unique Index `Review_userId_tourId_active_key` (`WHERE deleted = false`) + catch `P2002` → `409` | `30744cd`, `79ce920` · `migration.sql`, `tours/[slug]/reviews/route.ts` | `[x]` |
| **P1-3** | **Sửa Docker Quickstart & live `/openapi.json` (`200`):** Thêm stage/service `migrator` (`profiles: ["tools"]`), biến `POSTGRES_PORT`, tạo route `src/app/openapi.json/route.ts`, cập nhật `README.md` & `docs/REVIEWER_GUIDE.md` | `360bd05`, `0865533` · `Dockerfile`, `docker-compose.yml`, `src/app/openapi.json/route.ts`, `README.md`, `REVIEWER_GUIDE.md` | `[x]` |
| **P1-4** | **Sửa CSP chặn Sentry browser & nối `getValidatedEnv()` vào runtime boot:** Tự nối Sentry origin hợp lệ từ `NEXT_PUBLIC_SENTRY_DSN` vào `connect-src`; gọi `getValidatedEnv()` trong `src/instrumentation.ts` khi Node boot | `0e28a6a` · `src/middleware.ts`, `src/instrumentation.ts` | `[x]` |
| **P1-5** | **Khôi phục tính bất biến Loyalty Ledger (ADR-005) & khóa race `cancel-request`:** Thêm `seq Int @default(1)` + `@@unique([userId, orderId, type, seq])`, bỏ `loyaltyTransaction.delete` thay bằng `ORDER_REDEEM_RECLAIM` append-only & hỗ trợ đa vòng earn/revoke/re-earn; khóa `Order FOR UPDATE` trên `cancel-request` | `30744cd`, `a5be96b` · `loyalty.ts`, `payment-webhook-reconcile.ts`, `cancel-request/route.ts`, `tier5-adversarial.mjs` | `[x]` |
| **P1-6** | **Vá Enumeration, PII `?phone=` & Hardening API biên:** Thống nhất lỗi chống dò mã đơn (`voucher/page.tsx`, `orders/[code]/status`, `order-claim.ts`), bỏ `?phone=` khỏi cả 2 nguồn email, constant-time `DUMMY_BCRYPT_HASH` cho `login`, rate limit `POST news/[slug]`, `AbortSignal.timeout` cho Cloudinary & Google OAuth, `unstable_cache` cho `ai/chat`, cộng Fix-the-Class `parseJsonObject` cho 14 route | `814f8c8`, `28810ae`, `cd9fbca` · `request-json.ts`, `voucher/page.tsx`, `status/route.ts`, `order-claim.ts`, `order-post-actions.ts`, `login/route.ts`, `news/[slug]/route.ts`, `storage.ts`, `ai/chat/route.ts` | `[x]` |
| **P1-7** | **Tăng coverage `payment-webhook.ts` & test hồi quy P0/P1:** Thêm 27 unit tests (`181/181`, `payment-webhook.ts` lên **100% Lines / 97.5% Branch**) + 4 API E2E (`T2-M1-01..04`, **133/133 PASS**) | `c2b6b66` · `tests/unit/milestone1-hardening.test.ts`, `scripts/e2e/tiers/tier2-boundaries.mjs` | `[x]` |

### 2.3. Nhóm Vệ sinh Repo, Infra & Docs Sync (3/3 DONE)

| ID | Hạng mục | Bằng chứng | Trạng thái |
| :--- | :--- | :--- | :---: |
| **HYG-1** | **Chuẩn hóa Prettier toàn repo & gắn `format:check` vào CI** + tạo `.gitattributes` LF | `8a976f1`, `36d5c50` · `.gitattributes`, `.github/workflows/ci.yml`, 322 files | `[x]` |
| **HYG-2** | **Dọn rác Git local:** `git worktree prune` (13 worktrees cũ + 7 worktrees Swarm M1) & xóa toàn bộ nhánh local đã tích hợp | Chỉ còn duy nhất worktree & nhánh `main` sạch | `[x]` |
| **HYG-3** | **Khắc phục cảnh báo Infra & đồng bộ Docs:** Bổ sung `directUrl = env("DIRECT_URL")` (Option A), bỏ `ENV JWT_SECRET` tại `Dockerfile:21` (0 cảnh báo Buildx), nâng Actions lên Node 24 (`@v7`/`@v6`/`@v4`), sync ADR-005, ADR-012 & `PERFORMANCE.md` | `30744cd`, `360bd05`, `87ab0be` · `schema.prisma`, `Dockerfile`, `ci.yml`, `DECISIONS.md`, `PERFORMANCE.md` | `[x]` |

---

## 3. Tiêu chí Nghiệm thu Milestone 1 (Release Freeze Gate)

1. `[x]` `P0 = 0`, `P1 = 0` — 17/17 hạng mục đã khóa test hồi quy.
2. `[x]` Local gates: `tsc --noEmit`, `lint:ci`, `format:check`, `test:coverage` (**181/181, 93.58% Lines**), `prisma validate`, `npm audit` (**0 vulns**), `npm run build` đều **PASS 100%**.
3. `[x]` Docker Quickstart (`up -d --build` + `migrator` + `/api/healthz` + `/api/health` + `/openapi.json` = `200`) + **133/133 API E2E (822 assertions, zero stock drift)** đã xác minh thực tế trên Docker Engine cục bộ.
4. `[x]` Đã thêm `PAYMENT_WEBHOOK_SECRET` (`production`, `preview`) & `DIRECT_URL` (`production,preview`) dạng `Secret` trên Vercel, áp migration `20261217000000_loyalty_seq_and_review_partial_unique` lên Neon DB Production (`Database schema is up to date!`), push `origin/main` → GitHub Actions CI run `49971669907` **5/5 jobs XANH** (0 annotations) & Production live `/api/healthz`, `/api/health`, `/openapi.json` đều `200`.
5. `[x]` Local Git sạch (đã gỡ toàn bộ 7 worktree & nhánh `swarm-w*`, chỉ còn duy nhất `main`).

---

## 4. Active Milestone — Milestone 2A: Production Audit & Showcase Polish (`AUD-1..5`)

**Trạng thái:** `LOCAL ACCEPTED (5/5 DONE) — Đã nghiệm thu diff & local gates trên main (299bdec..bd734bd); chờ push origin/main → CI 5/5 xanh → Re-audit live & cắt Release v1.0.0`

### Baseline Audit Live (`2026-12-17`, commit `4d772f4` / `4fddc6f`)
- **Google PageSpeed Insights:** Desktop **100 / 100 / 100 / 100** (FCP `0.3s`, LCP `0.6s`, TBT `20ms`, CLS `0`) · Mobile **99 / 100 / 100 / 100** (FCP `0.9s`, LCP `2.2s`, TBT `10ms`, CLS `0.005`)
- **MDN HTTP Observatory:** Grade **`A+` (`125 / 100`, 12/12 passed)**
- **WAVE (WebAIM):** AIM Score **`9.6 / 10`** (`0` Errors, `0` Contrast Errors, `21` Alerts *Very small text*)
- **OpenGraph.xyz:** `0` Errors, `0` Warnings, `12` Good checks (trang chủ)
- **Live Browser QA (Desktop `1440×900` & Mobile `390×844`):** `0` console errors, `0` HTTP ≥ 400, `0` horizontal overflow

### Backlog Milestone 2A (`AUD-1..5` — 5/5 Local Accepted)

| ID | Mức độ | Hạng mục | Bằng chứng commit / file | Trạng thái |
| :--- | :-: | :--- | :--- | :---: |
| **AUD-1** | **P1 (SEO)** | **Sửa lỗi kế thừa sai `canonical="/"` & đồng bộ Metadata/OG cho mọi trang công khai:** gỡ `canonical`/`openGraph.url` khỏi root `layout.tsx`, chuyển về `(client)/page.tsx`, đồng bộ `title`/`description`/`canonical`/`openGraph` cho `/tours`, `/tours/[slug]` (bỏ truyền `images: []`), `/news`, `/news/[slug]`, `/contact`, `/privacy`, `/terms` | `299bdec` · `layout.tsx`, `(client)/page.tsx`, `tours/page.tsx`, `tours/[slug]/page.tsx`, `news/page.tsx`, `news/[slug]/page.tsx`, `contact/page.tsx`, `privacy/page.tsx`, `terms/page.tsx` | `[x]` |
| **AUD-2** | **P1 (UI)** | **Sửa lỗi cắt chữ rating (`5.0 (1)` → `5...`) trên `TourCard`:** đổi sang 1 icon `Star` (`aria-hidden="true"`) + `5.0 (1)` (`whitespace-nowrap`, bỏ `truncate`), giữ `{hotelStar}★` và `Số chỗ còn` gọn + `flex-wrap` an toàn | `304928b` · `src/components/client/TourCard.tsx` | `[x]` |
| **AUD-3** | **P1 (Perf)** | **Chặn tải quá khổ ảnh Unsplash `w=3840`:** tách helper `computeCdnMaxWidth`/`clampCdnWidth`/`buildCdnImageUrl` trong `src/lib/image-quality.ts`, khóa trần width trong `SmartImage.tsx` (tối đa `1920`, card `640 → 800`), đồng bộ `sizes`/`targetWidth` trên card & gallery/thumbnail + thêm 5 unit tests | `36db254` · `src/lib/image-quality.ts`, `SmartImage.tsx`, `TourCard.tsx`, `HomePageClient.tsx`, `HomeDealSection.tsx`, `HomeNewsSection.tsx`, `TourGalleryLightbox.tsx`, `tests/unit/smart-image-cdn.test.ts` | `[x]` |
| **AUD-4** | **P2 (A11y)** | **Triệt tiêu 21 cảnh báo `Very small text` trên WAVE:** nâng chữ `< 12px` hiển thị trên `/` và `TourCard` (kể cả `BrandLogo`, header/footer, hero search, deal/news) lên tối thiểu `text-[12px]` | `e2f1be3` · `TourCard.tsx`, `HomeDealSection.tsx`, `HomeHeroSearch.tsx`, `HomeNewsSection.tsx`, `BrandLogo.tsx`, `ClientHeader.tsx`, `ClientFooter.tsx`, `HeaderTopBar.tsx`, `MobileNavDrawer.tsx`, `DatePickerInput.tsx`, `SearchAutocompleteBox.tsx`, `AiTravelAssistant.tsx` | `[x]` |
| **AUD-5** | **P2 (UX)** | **Đánh bóng 3 hạt sạn bố cục:** `CatalogToolbar` 6 nút sort nằm gọn 1 hàng Desktop (`lg:flex-nowrap`); `DepartureBookingPanel` select `Khởi Hành Tại:` chuẩn chiều cao `h-10` căn giữa dọc + `ChevronDown` `aria-hidden`; `news/page.tsx` nâng cấp `NewsPageFallback` skeleton có cấu trúc (`aria-busy="true"`) | `bd734bd` · `CatalogToolbar.tsx`, `DepartureBookingPanel.tsx`, `src/app/(client)/news/page.tsx` | `[x]` |

### Lưu ý rút lõi bàn giao (Post-Deploy Re-Audit Checklist)
1. Sau khi `git push origin main` và Vercel build xong, cần re-check trực tiếp trên `https://travel-vn-kappa.vercel.app`:
   - Canonical & OG trên `/tours`, `/news`, `/contact` (không còn trỏ về `/`).
   - Tagline `DU LỊCH VIỆT` trong `BrandLogo` (Mobile `390px` & Footer) và hàng 6 nút sort `CatalogToolbar` (`1024px` & `1440px`).
   - PageSpeed Insights (verify `Improve image delivery` giảm mạnh `w=3840`) và WAVE trên `/` (verify số alert *Very small text* giảm sát `0`).
2. Các trang phụ ngoài `/` (như stepper trong `/tours/[slug]`, `/account`, review feed) vẫn giữ một vài nhãn `11px` nằm ngoài scope `AUD-4` — không chặn `v1.0.0`.

---

## 5. Nhật ký Quyết định & Tiến độ (Decision & Progress Log)

| Ngày | Sự kiện / Quyết định | Ghi chú / Bằng chứng |
| :--- | :--- | :--- |
| **2026-12-17** | Khởi tạo vai trò `👑 [LEAD] TravelVN` & Onboarding Audit Read-only | Xác nhận `fcba0d1`, phát hiện CI `main` đỏ (`T2-F10-05`), 7 P0, 7 P1, 404 Prettier drift, 13 prunable worktrees. |
| **2026-12-17** | Chốt North Star & Milestone 1 | Mục tiêu: Portfolio / Interview Showcase chuẩn Production-grade. Phạm vi Đợt 1: Dập lửa P0 + P1 & Vệ sinh Repo. Tạo `docs/LEAD_PLAYBOOK.md`, `docs/LEAD_STATUS.md`, `AGENTS.md` (`77fa996`). |
| **2026-12-17** | Lập `/plan`, chốt Option A (`DIRECT_URL`) & chạy `/swarm` 3 Wave | Hoàn tất 17/17 hạng mục (`P0-1..7`, `P1-1..7`, `HYG-1..3`) qua 22 atomic commits sạch trên `main`. Pass 100% local gates (181/181 unit, `payment-webhook.ts` 100% lines), Docker Quickstart (`migrator` + `/openapi.json` `200`) & 133/133 API E2E (zero stock drift). |
| **2026-12-17** | **Phát hành & Chốt đóng Milestone 1** | Thêm `PAYMENT_WEBHOOK_SECRET` & `DIRECT_URL` (type `Secret`) trên Vercel, áp migration `20261217000000_loyalty_seq_and_review_partial_unique` qua Neon non-pooler `DIRECT_URL`, push `origin/main` (`4d772f4`). CI run `49971669907` **5/5 jobs XANH** (Lint 38s, API E2E 2m25s, Playwright 2m34s, Docker Smoke 5m28s, Deploy 4s; 0 warnings). Live `https://travel-vn-kappa.vercel.app` PASS `/api/healthz` (200), `/api/health` (200, `db: connected`), `/openapi.json` (200, `126,861 B`). Dọn sạch 7 worktree/nhánh `swarm-w*`. |
| **2026-12-17** | **Production Web Audit & Mở Milestone 2A (`AUD-1..5`)** | Chạy audit live 4 công cụ + Live UI QA (PageSpeed Desktop 100/100/100/100, Mobile 99/100/100/100, MDN Observatory A+ 125/100, WAVE 9.6/10, OpenGraph 0 lỗi). Soi ra 5 mục polish (`AUD-1..5`: SEO canonical trang con, cắt chữ rating, `SmartImage` `w=3840`, 21 WAVE very small text, 3 hạt sạn UI `/tours` & `/news`) và giao Chat Lính xử lý gọn trước khi tag `v1.0.0`. |
| **2026-12-17** | **Nghiệm thu cục bộ Milestone 2A (`299bdec..bd734bd`)** | Chat lính (`3644b664`) hoàn tất 5/5 mục với 5 atomic commits sạch (0 file out-of-scope). Sếp xác minh trực tiếp `git diff`, `tsc`, `lint:ci` (0 warning), `format:check`, `test:coverage` (**186/186 tests, 93.58% Lines**), `npm run build` PASS. Sẵn sàng `git push origin main` → re-audit live → cắt `v1.0.0`. |
