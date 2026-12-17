# TravelVN (`VN.TRAVEL`) — Project Lead Status & Backlog (SSOT)

> **Cập nhật lần cuối:** 2026-12-17
> **Baseline Commit:** `fcba0d1` (`main...origin/main`, working tree sạch)
> **Mục tiêu ưu tiên (North Star):** **Portfolio / Interview Showcase chuẩn Production-grade** — CI/CD trên `main` xanh 100%, reviewer chạy Docker/test mượt không lỗi, kiến trúc & bảo mật kín kẽ không hở sườn khi bị vặn phỏng vấn.

---

## 1. System Snapshot & Baseline Metrics (Verified `fcba0d1`)

| Hạng mục | Thực tế kiểm chứng | Trạng thái |
| :--- | :--- | :---: |
| **Quy mô codebase** | 412 tracked files trong `src/` (410 `.ts`/`.tsx`, max 448 dòng), 55 pages (36 Admin + 19 Client), 85 API routes (100% khớp `openapi.json`), 19 Prisma models & 9 enums | ✅ |
| **TypeScript / ESLint / Prisma / Audit** | `tsc --noEmit` PASS · `lint:ci` (`--max-warnings 0`) PASS · `prisma validate` PASS · `npm audit --omit=dev` 0 vulns · 0 `any` / 0 `TODO` / 0 `@ts-ignore` | ✅ |
| **Vitest Unit & Coverage** | `10 files, 154/154 tests` PASS (`88.79%` Stmts / `81.45%` Branch / `92.6%` Funcs / `90.12%` Lines trên 30 file `src/lib/*`; `payment-webhook.ts` 26.31%) | ⚠️ |
| **GitHub Actions CI (`main`)** | 2 runs mới nhất (`49721691411`, `49562991795`) **FAIL** ở Job 2 (`T2-F10-05`, `128/129`) → Job 5 Auto-Deploy bị skip | 🔴 |
| **Prettier (`npm run format:check`)** | **FAIL 404 files** (37 CRLF-only + 367 style drift thật); chưa gắn vào CI | 🔴 |
| **Live Vercel (`sin1`)** | `/api/healthz` `200`, `/api/health` `200` (`db: connected`, `793ms`), `/llms.txt` `200`, **`/openapi.json` `404`** | ⚠️ |
| **Local Git Hygiene** | 13 linked worktrees `swarm-*` (`prunable`) + 16 nhánh local đã merge xong (`--no-merged main` = 0) | ⚠️ |

---

## 2. Active Milestone — Milestone 1: Đợt 1 — Dập lửa P0 + P1 & Vệ sinh Repo

**Trạng thái:** `Chưa lập /plan` *(đã chốt phạm vi với Project Owner, chờ lập `/plan` và chia batch thực thi)*

### 2.1. Nhóm P0 — Blocker CI, Toàn vẹn Tồn kho/Tiền & Bảo mật Nghiêm trọng (7 hạng mục)

| ID | Hạng mục | Bằng chứng file / dòng | Trạng thái |
| :--- | :--- | :--- | :---: |
| **P0-1** | **Cứu CI `main` đang ĐỎ (`T2-F10-05`):** Cập nhật test đọc `src/lib/redirect-path.ts` thay vì regex tìm trong `login/page.tsx` sau refactor `3d3924d` | `scripts/e2e/tiers/tier2-boundaries.mjs:1762-1780`, `src/lib/redirect-path.ts` | `[ ]` |
| **P0-2** | **Vá bypass tồn chỗ `TourDeparture`, thao túng giá & đặt ngày quá khứ:** Cấm `departureId: null` khi tour đang có `TourDeparture` active; loại departure hết chỗ khỏi giá min hoặc sync chặt; chặn `departureDate < startOfToday` trong `reserveDepartureItem` | `src/lib/orders/order-reservation.ts:74-80,291-304`, `src/lib/departure-sync.ts:35-83` | `[ ]` |
| **P0-3** | **Vá OAuth Pre-Hijacking + cướp đơn guest:** Khi merge tài khoản credentials sẵn có qua Google OAuth (hoặc chưa xác thực email), hủy `password` cũ hoặc không auto-merge vào tài khoản password chưa verify, tăng `tokenVersion++` đá toàn bộ JWT cũ trước khi claim đơn guest | `src/lib/oauth.ts:129-168`, `src/app/api/client/auth/register/route.ts:170-180` | `[ ]` |
| **P0-4** | **Đồng bộ biến môi trường Email (`EMAIL_FROM` vs `RESEND_FROM_EMAIL`):** Hỗ trợ chuẩn thống nhất giữa `.env.example`, `docker-compose.yml` và `src/lib/email.ts` (ưu tiên `RESEND_FROM_EMAIL` fallback `EMAIL_FROM` hoặc chuẩn hóa 1 tên xuyên suốt) | `src/lib/email.ts:70`, `.env.example:43`, `docker-compose.yml:47` | `[ ]` |
| **P0-5** | **Vá lỗi "chết đói vĩnh viễn" ở Cron mời review sau tour:** Lọc cửa sổ ngày ngay trong query DB và/hoặc đánh dấu skip cho đơn quá hạn 3 ngày để không kẹt mãi 50 đơn cũ; khóa/claim nguyên tử tránh gửi trùng khi cron chồng | `src/app/api/cron/lifecycle-emails/route.ts:91-135` | `[ ]` |
| **P0-6** | **Hardening Payment Webhook:** Thêm rate limit, giới hạn payload lưu khi sai chữ ký (chống phình DB), bỏ fallback về `JWT_SECRET` ở production, đưa check trùng `eventId` vào trong `$transaction` và không ghi đè audit `outcome` thành công | `src/app/api/webhooks/payment/route.ts`, `src/lib/payment-webhook.ts:24,108-116`, `src/lib/payment-webhook-helpers.ts:55-66,83-114` | `[ ]` |
| **P0-7** | **Vá cụm lỗi Coupon (`usedCount` & phạm vi giảm):** Re-increment `usedCount` khi reopen đơn hủy (chặn trừ trùng thành âm), tính giảm `%` chỉ trên các item khớp phạm vi tour thay vì toàn giỏ `.some()`, đồng bộ đếm `paidOrderCount` giữa `/coupons/validate` và `order-pricing.ts`, thêm rate limit + bắt lỗi `req.json()` | `src/lib/orders/admin-order-update.ts:141-178`, `src/lib/payment-webhook-reconcile.ts:142-228`, `src/lib/coupons-service.ts:107-134`, `src/app/api/client/coupons/validate/route.ts:54-61` | `[ ]` |

### 2.2. Nhóm P1 — Hardening Bảo mật, Kiến trúc & Trải nghiệm Reviewer (7 hạng mục)

| ID | Hạng mục | Bằng chứng file / dòng | Trạng thái |
| :--- | :--- | :--- | :---: |
| **P1-1** | **Vá RBAC hạ quyền ngược cấp trên `PUT`/`DELETE /api/admin/settings/roles/[id]`:** Bắt buộc gọi `canManageRolePermissions(admin, existing)` cho tập quyền hiện tại của role đích trước khi cho sửa/xóa | `src/app/api/admin/settings/roles/[id]/route.ts:51-98,162-193` | `[ ]` |
| **P1-2** | **Chặn user tự mở ẩn Review bị Admin ẩn & chống tạo trùng review:** Không ghi đè `status: ACTIVE` khi user sửa review `INACTIVE` (chặn sửa hoặc giữ nguyên `INACTIVE`); bổ sung constraint/guard chống TOCTOU trùng `(userId, tourId)` | `src/app/api/client/tours/[slug]/reviews/route.ts:168-176,252-279`, `prisma/schema.prisma` | `[ ]` |
| **P1-3** | **Sửa Docker Quickstart & live link `/openapi.json` (`404`):** Đảm bảo lệnh `migrate deploy` + `seed` trong `README.md` & `docs/REVIEWER_GUIDE.md` chạy thành công thật sự trên Docker compose (vd: service/profile `migrate` hoặc `docker compose run`); cập nhật note OAuth Sandbox khi `NODE_ENV=production`; serve `/openapi.json` trả `200` (khớp `public/llms.txt:7`) | `README.md:85`, `docs/REVIEWER_GUIDE.md:27-28,37`, `Dockerfile`, `public/llms.txt:7` | `[ ]` |
| **P1-4** | **Sửa CSP chặn Sentry browser & nối `getValidatedEnv()` vào runtime boot:** Cho phép ingest Sentry (hoặc `tunnelRoute` trong `next.config.mjs`); gọi `getValidatedEnv()` trong `src/instrumentation.ts` để fail-fast thật khi boot | `src/middleware.ts:15`, `next.config.mjs`, `src/instrumentation.ts`, `src/lib/env.ts:141-161` | `[ ]` |
| **P1-5** | **Khôi phục tính bất biến của Loyalty Ledger (ADR-005) & khóa race `cancel-request`:** Thay `tx.loyaltyTransaction.delete(...)` bằng bút toán bù trừ append-only; xử lý đúng trường hợp re-approve đơn đã revoke điểm; thêm bắt lỗi `req.json()` và conditional update/lock cho `cancel-request` | `src/lib/payment-webhook-reconcile.ts:57-59`, `src/lib/loyalty.ts:355-391`, `src/app/api/client/account/orders/[id]/cancel-request/route.ts:39-135` | `[ ]` |
| **P1-6** | **Vá Enumeration, PII `?phone=` & Hardening API biên:** Thống nhất lỗi chống dò mã đơn (`voucher/page.tsx`, `orders/[code]/status`, `order-claim.ts`), bỏ `?phone=` khỏi link email (`order-post-actions.ts`), không lộ OAuth/locked trước khi check password (`client/auth/login`), thêm rate limit `POST news/[slug]`, thêm `AbortSignal.timeout` cho Cloudinary (`storage.ts`) & Google OAuth callback, bắt lỗi `req.json()` + cache/TTL ngắn cho catalog 60 tour trong `ai/chat/route.ts` | `src/app/(client)/orders/[code]/voucher/page.tsx`, `src/lib/orders/order-post-actions.ts:91-93`, `src/app/api/client/auth/login/route.ts:109-121`, `src/lib/storage.ts:102`, `src/app/api/client/ai/chat/route.ts:72-158` | `[ ]` |
| **P1-7** | **Tăng coverage cho `payment-webhook.ts` & test hồi quy cho toàn bộ P0/P1:** Bổ sung unit tests + API E2E assertions khóa chặt tất cả các bug P0/P1 vừa vá (chống regression) | `tests/unit/`, `scripts/e2e/` | `[ ]` |

### 2.3. Nhóm Vệ sinh Repo, Infra & Docs Sync (P2 — đi kèm Đợt 1)

| ID | Hạng mục | Bằng chứng | Trạng thái |
| :--- | :--- | :--- | :---: |
| **HYG-1** | **Chuẩn hóa Prettier toàn repo & gắn `format:check` vào CI** (xử lý 404 files lệch style/CRLF, kèm `.gitattributes` nếu cần để Windows/Linux đồng bộ LF) | `npm run format:check`, `.prettierrc`, `.github/workflows/ci.yml` | `[ ]` |
| **HYG-2** | **Dọn rác Git local:** `git worktree prune` (13 worktrees `swarm-*`) và xóa 16 nhánh local đã merge xong vào `main` | `git worktree list`, `git branch --merged main` | `[ ]` |
| **HYG-3** | **Khắc phục cảnh báo Infra & đồng bộ Docs:** Bổ sung `directUrl = env("DIRECT_URL")` (hoặc đồng bộ `PERFORMANCE.md`), xử lý cảnh báo `SecretsUsedInArgOrEnv` ở `Dockerfile:21`, nâng cấp GitHub Actions Node 20 deprecated, sync ADR-012 (`DECISIONS.md`) theo Interactions API SSE | `prisma/schema.prisma`, `Dockerfile:21`, `.github/workflows/ci.yml`, `docs/DECISIONS.md` | `[ ]` |

---

## 3. Tiêu chí Nghiệm thu Milestone 1 (Release Freeze Gate)

Milestone 1 chỉ được đánh dấu **DONE** khi đạt đủ toàn bộ điều kiện bằng chứng sau:
1. `P0 = 0`, `P1 = 0` — tất cả hạng mục mục 2.1, 2.2, 2.3 đều có unit/integration test khóa hồi quy.
2. Local gates: `npx tsc --noEmit`, `npm run lint:ci`, `npm run format:check`, `npm run test:coverage`, `npx prisma validate`, `npm audit --omit=dev --audit-level=moderate` đều **PASS 100%**.
3. Docker Quickstart mới (`README.md` & `docs/REVIEWER_GUIDE.md`) chạy thực tế sạch từ đầu đến cuối (`migrate deploy` + `seed` + `/api/healthz` + `/api/health` + `/openapi.json` = `200`).
4. GitHub Actions CI trên `main` **XANH 5/5 jobs** (kể cả `5-Tier API E2E`, `Playwright E2E`, `Docker Smoke`).
5. Local Git sạch: `0` prunable worktrees, `0` merged stale local branches.

---

## 4. Nhật ký Quyết định & Tiến độ (Decision & Progress Log)

| Ngày | Sự kiện / Quyết định | Ghi chú / Bằng chứng |
| :--- | :--- | :--- |
| **2026-12-17** | Khởi tạo vai trò `👑 [LEAD] TravelVN` & Onboarding Audit Read-only | Xác nhận `fcba0d1`, phát hiện CI `main` đỏ (`T2-F10-05`), 7 P0, 7 P1, 404 Prettier drift, 13 prunable worktrees. |
| **2026-12-17** | Chốt North Star & Milestone 1 | Mục tiêu: Portfolio / Interview Showcase chuẩn Production-grade. Phạm vi Đợt 1: Dập lửa P0 + P1 & Vệ sinh Repo. Tạo `docs/LEAD_PLAYBOOK.md`, `docs/LEAD_STATUS.md`, `AGENTS.md`. |
