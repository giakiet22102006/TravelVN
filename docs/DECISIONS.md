# Architectural Decision Records (ADRs) — TravelVN (`VN.TRAVEL`)

Tài liệu này ghi nhận **12 quyết định kiến trúc cốt lõi** của nền tảng mini-OTA **TravelVN**, bao gồm bối cảnh bài toán, lựa chọn đã chốt, các phương án thay thế bị loại bỏ và đánh đổi kỹ thuật (trade-offs) thực tế.

---

## Mục lục ADRs

| ID | Quyết định | Trạng thái | Tệp nguồn tiêu biểu |
| --- | --- | --- | --- |
| [ADR-001](#adr-001-nextjs-15-app-router-rsc--route-handlers-vs-spa--express-tách-rời) | Next.js 15 App Router (RSC + Route Handlers) vs SPA + Express tách rời | Accepted | `next.config.mjs`, `src/app/` |
| [ADR-002](#adr-002-postgresql--prisma-versioned-migrations-vs-db-push--nosql) | PostgreSQL 16 + Prisma Versioned Migrations (`migrate deploy`) vs `db push` / NoSQL | Accepted | `prisma/schema.prisma`, `prisma/migrations/` |
| [ADR-003](#adr-003-atomic-seat-hold-15-phút--lazy-expiration--cron) | Atomic Seat Hold (TTL 15 phút) + Lazy Expiration & Cron | Accepted | `src/lib/order-holds.ts`, `src/app/api/cron/expire-orders/route.ts` |
| [ADR-004](#adr-004-pessimistic-row-level-lock-select--for-update-cho-late-payment-webhook) | Pessimistic Row-Level Lock (`SELECT ... FOR UPDATE`) cho Late-Payment Webhook | Accepted | `src/lib/payment-webhook.ts`, `src/app/api/webhooks/payment/route.ts` |
| [ADR-005](#adr-005-immutable-loyalty-ledger-với-composite-unique-chống-cộngtrừ-trùng) | Immutable Loyalty Ledger (`@@unique([userId, orderId, type, seq])` + `ORDER_REDEEM_RECLAIM`) | Accepted | `src/lib/loyalty.ts`, `prisma/schema.prisma` |
| [ADR-006](#adr-006-cryptographic-jwt-separation--dual-revocation-tokenversion--pwdsig) | Cryptographic JWT Separation (`ADMIN_JWT_SECRET` vs `JWT_SECRET`) + Dual Revocation | Accepted | `src/lib/jwt.ts`, `src/lib/auth.ts`, `src/lib/client-auth.ts` |
| [ADR-007](#adr-007-edge-middleware-originsec-fetch-site-csrf--per-request-nonce-csp) | Edge Middleware Origin / `Sec-Fetch-Site` CSRF Guard + Per-Request Nonce CSP | Accepted | `src/middleware.ts`, `next.config.mjs` |
| [ADR-008](#adr-008-upstash-redis-rest-atomic-pexpire-nx--ipv6-64--fail-open-fallback) | Upstash Redis REST Single-Pipeline `PEXPIRE NX` + IPv6 `/64` + Fail-Open Fallback | Accepted | `src/lib/rate-limit.ts` |
| [ADR-009](#adr-009-centralized-fail-safe-auditlog--logger-secret-redaction) | Centralized Fail-Safe `AuditLog` & Logger Secret Redaction | Accepted | `src/lib/audit.ts`, `src/lib/logger.ts` |
| [ADR-010](#adr-010-4mb-serverless-upload-cap-single-source-of-truth--magic-bytes) | 4MB Serverless Upload Cap (`UPLOAD_LIMITS`) + Magic-Bytes Verification | Accepted | `src/lib/upload-limits.ts`, `src/lib/storage.ts`, `src/app/api/upload/route.ts` |
| [ADR-011](#adr-011-zero-cost-optional-sentry-instrumentation--split-health-probes--sigterm-exit-0) | Optional `@sentry/nextjs` Dynamic Instrumentation + Split `/api/healthz` & `/api/health` + SIGTERM Exit-0 | Accepted | `src/instrumentation.ts`, `scripts/docker-entrypoint.mjs` |
| [ADR-012](#adr-012-gemini-interactions-api-sse-fallback-chain--heuristic-nlp--denormalized-review-summary) | `@google/genai` Interactions API SSE Fallback Chain → Heuristic NLP & Denormalized Review Summaries | Accepted | `src/lib/ai/`, `src/lib/ai-tools/`, `src/lib/review-service.ts` |

---

## ADR-001: Next.js 15 App Router (RSC + Route Handlers) vs SPA + Express tách rời

- **Bối cảnh:** TravelVN vừa là Storefront du lịch cần SEO mạnh (SSR/ISR cho trang tour, cẩm nang du lịch, OpenGraph), vừa có Admin RBAC Portal và 85 REST API endpoints.
- **Quyết định:** Sử dụng **Next.js 15 App Router** làm full-stack monolith: React Server Components (RSC) cho Storefront, Client Components cho Admin/Checkout tương tác cao, và Route Handlers (`src/app/api/**`) cho toàn bộ API.
- **Phương án bị loại:** Tách React/Vite SPA + Express/NestJS backend riêng — tăng gấp đôi chi phí deploy, cấu hình CORS/cookie cross-domain phức tạp, và mất lợi thế chia sẻ TypeScript types + Prisma client trực tiếp.
- **Đánh đổi:**
  - *Ưu điểm:* Một codebase TypeScript đồng nhất, First Load JS gọn (~103 kB), deploy zero-config lên Vercel (`sin1`) hoặc Docker standalone (`output: "standalone"`).
  - *Nhược điểm:* Bị ràng buộc giới hạn payload serverless (4.5 MB trên Vercel) và cold start nếu dùng thư viện nặng — đã xử lý ở ADR-010 và ADR-011.

---

## ADR-002: PostgreSQL 16 + Prisma Versioned Migrations vs `db push` / NoSQL

- **Bối cảnh:** Nghiệp vụ OTA đòi hỏi tính nhất quán ACID tuyệt đối trên tồn chỗ (`TourDeparture`), đơn hàng (`Order`), sổ cái điểm thưởng (`LoyaltyTransaction`) và nhật ký webhook (`PaymentWebhookLog`).
- **Quyết định:** Dùng **PostgreSQL 16** (Neon Serverless ở production, `postgres:16-alpine` ở Docker local) kết hợp **Prisma 6** với **Versioned SQL Migrations** (`prisma migrate deploy`).
- **Phương án bị loại:**
  - *MongoDB / NoSQL:* Thiếu join quan hệ chuẩn hóa và khóa hàng (`SELECT ... FOR UPDATE`) gọn nhẹ cho kịch bản tranh chấp tồn chỗ và late-payment.
  - *`prisma db push` trên production:* Không có lịch sử thay đổi schema, dễ gây drift hoặc mất dữ liệu ngoài ý muốn khi đổi kiểu cột.
- **Đánh đổi:**
  - *Ưu điểm:* Mọi thay đổi schema đều có tệp SQL có thể review trong Git, tái lập 100% ở CI/CD và Docker.
  - *Nhược điểm:* Tốn thêm bước tạo migration khi phát triển local (`npm run db:migrate:dev`).

---

## ADR-003: Atomic Seat Hold (15 phút) + Lazy Expiration & Cron

- **Bối cảnh:** Khi nhiều khách cùng đặt 2 ghế cuối cùng của một chuyến khởi hành (`TourDeparture`), mô hình đọc-rồi-ghi (`findUnique` → kiểm tra → `update`) sẽ dính **TOCTOU race condition** dẫn đến bán quá chỗ (oversell). Ngoài ra, khách bỏ ngang lúc thanh toán sẽ làm "treo" chỗ vĩnh viễn.
- **Quyết định:**
  1. Trừ chỗ nguyên tử bằng **conditional `updateMany`** (`WHERE id = $depId AND stockAdult >= $qtyAdult AND ...`) trong cùng transaction tạo `Order` (`status = INITIAL`, `expiresAt = NOW() + 15m`). Nếu `count === 0` → rollback và trả `409 Conflict`.
  2. Giải phóng chỗ hết hạn bằng cơ chế kép: **Just-in-Time Lazy Expiration** (`releaseExpiredOrderHolds` chạy trước các thao tác kiểm tra/đặt chỗ/tra cứu) kết hợp **Cron Job** (`/api/cron/expire-orders`) quét định kỳ.
- **Phương án bị loại:** Chỉ dựa vào Cron mỗi 1 phút — tốn tài nguyên và không tương thích Vercel Hobby plan (chỉ cho cron theo ngày); đồng thời vẫn tồn tại khoảng trễ 1 phút khiến khách nhìn thấy "hết chỗ" ảo.
- **Đánh đổi:**
  - *Ưu điểm:* Không bao giờ oversell kể cả dưới tải đồng thời cao; tồn kho luôn chính xác tại thời điểm đọc/đặt nhờ lazy expiration + composite index `(status, paymentStatus, expiresAt)`.
  - *Nhược điểm:* Request đọc/đặt đôi khi gánh thêm 1 bước sweep nhỏ (đã tối ưu bằng index B-tree để tốn < 1 ms).

---

## ADR-004: Pessimistic Row-Level Lock (`SELECT ... FOR UPDATE`) cho Late-Payment Webhook

- **Bối cảnh:** Cổng thanh toán (SePay/VietQR) có thể gửi webhook trùng lặp (retry) hoặc gửi **muộn** sau khi đơn hàng đã hết hạn 15 phút và bị hệ thống tự hủy (`CANCELLED`).
- **Quyết định:**
  1. Xác thực chữ ký **HMAC-SHA256** bằng `crypto.timingSafeEqual` trên raw body và chống trùng bằng `PaymentWebhookLog.eventId @unique`.
  2. Trong transaction xử lý webhook (`src/lib/payment-webhook.ts`), thực hiện **khóa bi quan ở mức dòng (`SELECT ... FROM "Order" WHERE code = $1 FOR UPDATE`)** để tuần tự hóa mọi tác động lên cùng một đơn hàng.
  3. Nếu đơn đã `CANCELLED` nhưng tiền đã vào: thử giữ lại chỗ (`LATE_PAID_REAPPROVED`); nếu chuyến đã hết chỗ, rollback phần giữ chỗ và cập nhật `paymentStatus = PAID`, `refundStatus = REFUND_REQUIRED` (`LATE_PAID_REFUND_REQUIRED`) để Admin hoàn tiền.
- **Phương án bị loại:** Optimistic locking với retry loop ở application layer — phức tạp khi có nhiều side-effect (tồn chỗ + điểm thưởng + coupon + email).
- **Đánh đổi:**
  - *Ưu điểm:* Bảo toàn 100% sự toàn vẹn giữa dòng tiền ngân hàng và tồn kho; loại bỏ hoàn toàn race condition giữa cron hủy đơn và webhook thanh toán đến cùng mili-giây.
  - *Nhược điểm:* Giữ lock trên 1 dòng `Order` trong thời gian ngắn của transaction (chỉ vài mili-giây, không ảnh hưởng các đơn hàng khác).

---

## ADR-005: Immutable Loyalty Ledger với Composite Unique chống cộng/trừ trùng

- **Bối cảnh:** Khách hàng được thưởng chào mừng (`+100` điểm), tích `1%` khi thanh toán thành công, tiêu tối đa `20%` giá trị sau coupon, và hoàn/thu hồi điểm khi hủy đơn hoặc mở lại đơn thanh toán muộn (`LATE_PAID_REAPPROVED`). Nếu chỉ cộng/trừ trực tiếp vào cột `User.loyaltyPoints`, hoặc gọi `.delete()` xóa bút toán cũ khi mở lại đơn, lịch sử sổ cái sẽ mất dấu vết kiểm toán và retry/race condition dễ gây lệch số dư.
- **Quyết định:** Áp dụng mô hình **True Append-Only Ledger** (tuyệt đối **0 lệnh `.delete()`** trên `LoyaltyTransaction`):
  1. Bổ sung cột `seq Int @default(1)` với khóa duy nhất `@@unique([userId, orderId, type, seq])` để hỗ trợ nhiều chu kỳ bù trừ trên cùng một đơn hàng (hủy → mở lại → hủy) trong khi vẫn khóa idempotency cho từng bước (`seq`) ở tầng DB.
  2. Khi đơn đã hủy (được hoàn lại điểm tiêu) được mở lại/duyệt thanh toán muộn, ghi thêm bút toán bù trừ `ORDER_REDEEM_RECLAIM` (số âm) thay vì xóa bút toán hoàn điểm trước đó, cập nhật `loyaltyPoints` / `lifetimePoints` nguyên tử trong cùng Prisma transaction (`src/lib/loyalty.ts`, `src/lib/payment-webhook-reconcile.ts`).
- **Phương án bị loại:** Chỉ lưu tổng điểm trên bảng `User` không có sổ cái, hoặc xóa bản ghi `ORDER_REDEEM_REFUND` bằng `.delete()` khi reopen đơn — làm gãy chuỗi kiểm toán kế toán và phá vỡ tính bất biến của sổ cái.
- **Đánh đổi:**
  - *Ưu điểm:* Sổ cái bất biến 100% (mọi biến động điểm đều truy vết được bằng tổng các bút toán), idempotent ở tầng DB (lỗi `P2002` tự chặn ghi trùng theo `(userId, orderId, type, seq)`), và hỗ trợ đầy đủ vòng đời đơn hàng phức tạp (`BRONZE` / `SILVER` / `GOLD`).
  - *Nhược điểm:* Số dòng bảng `LoyaltyTransaction` tăng thêm khi có chu kỳ bù trừ (đã có index `(userId, createdAt)` tối ưu phân trang lịch sử).

---

## ADR-006: Cryptographic JWT Separation + Dual Revocation (`tokenVersion` + `pwdSig`)

- **Bối cảnh:** TravelVN có 2 cổng hoàn toàn khác biệt về mức độ rủi ro: Khách hàng (`/api/client/*`) và Quản trị viên (`/api/admin/*`). Nếu dùng chung 1 khóa ký JWT hoặc không thể thu hồi session ngay lập tức khi bị lộ thiết bị, hậu quả bảo mật rất nghiêm trọng.
- **Quyết định:**
  1. **Tách khóa mật mã:** Admin JWT (`admin_token`, `admin_reset_token`) ký và xác thực bằng `ADMIN_JWT_SECRET` (fallback `JWT_SECRET` kèm cảnh báo production nếu chưa cấu hình), tách biệt hoàn toàn với Client JWT (`client_token`, `client_reset_token` dùng `JWT_SECRET`), đồng thời ép thuật toán `HS256` và claim `type`/`purpose` riêng.
  2. **Thu hồi kép (Dual Revocation):** Mọi JWT đều mang `tv` (`tokenVersion`) và `pwdSig` (12 ký tự hex đầu của SHA-256 hash mật khẩu). Khi đổi mật khẩu hoặc gọi `/logout-all` (`tokenVersion++`), mọi token cũ trên tất cả thiết bị bị vô hiệu hóa tức thì.
  3. Lưu token trong `HttpOnly`, `SameSite=Lax`, `Secure` (trên HTTPS) cookie thay vì `localStorage`.
- **Phương án bị loại:** Lưu session state trên Redis/DB cho mỗi lần login hoặc dùng JWT thuần không có cơ chế revoke.
- **Đánh đổi:**
  - *Ưu điểm:* Không cần duy trì bảng session riêng nhưng vẫn hỗ trợ "Đăng xuất khỏi tất cả thiết bị" tức thì; chống leo thang đặc quyền chéo cổng ngay ở tầng mật mã.
  - *Nhược điểm:* Route API được bảo vệ cần đọc `tokenVersion` & `password` hash của user từ DB (thực chất đã cần đọc để kiểm tra `status`, `deleted`, và RBAC `permissions`).

---

## ADR-007: Edge Middleware Origin/`Sec-Fetch-Site` CSRF & Per-Request Nonce CSP

- **Bối cảnh:** Cookie `SameSite=Lax` giảm thiểu phần lớn CSRF nhưng chưa đủ cho defense-in-depth; đồng thời CSP tĩnh có `'unsafe-inline'` cho script làm suy yếu lớp phòng thủ XSS.
- **Quyết định:**
  1. **Edge CSRF Guard (`src/middleware.ts`):** Mọi request thay đổi trạng thái (`POST`, `PUT`, `PATCH`, `DELETE`) vào `/api/*` (trừ `/api/webhooks/*` và `/api/cron/*` xác thực bằng HMAC/Bearer) bị từ chối `403` nếu `Sec-Fetch-Site: cross-site` hoặc `Origin` không nằm trong tập origin hợp lệ (`nextUrl.origin`, `x-forwarded-host`, `NEXT_PUBLIC_APP_URL`).
  2. **Per-Request Nonce CSP:** Middleware sinh `nonce = btoa(crypto.randomUUID())` cho mỗi page request và gắn `script-src 'self' 'nonce-...' 'strict-dynamic'`, kèm `X-Request-Id` xuyên suốt và `X-Robots-Tag: noindex, nofollow` cho toàn bộ `/admin*` và `/api/admin*`.
  3. **Sandbox riêng cho `/uploads/*` (`next.config.mjs`):** `Content-Security-Policy: default-src 'none'; img-src 'self'; sandbox` chống thực thi SVG/HTML độc hại nếu có file local.
- **Phương án bị loại:** Synchronizer CSRF token riêng trong form/cookie (tăng boilerplate client-server trong khi Fetch Metadata + Origin check đạt hiệu quả tương đương trên mọi trình duyệt hiện đại).
- **Đánh đổi:**
  - *Ưu điểm:* Zero-overhead ở Edge, không cần client đọc thêm CSRF cookie, chặn XSS inline script triệt để.
  - *Nhược điểm:* Các trang có nonce CSP phải render động theo request thay vì static HTML cứng tại CDN edge.

---

## ADR-008: Upstash Redis REST Atomic `PEXPIRE NX` + IPv6 `/64` + Fail-Open Fallback

- **Bối cảnh:** Rate limiter in-memory không chia sẻ trạng thái giữa nhiều serverless instances trên Vercel. Ngoài ra, kẻ tấn công có thể xoay hậu tố IPv6 trong cùng dải `/64` để lách giới hạn IP, hoặc Redis timeout có thể làm sập toàn bộ API nếu fail-closed.
- **Quyết định:** Trong `src/lib/rate-limit.ts`:
  1. Chuẩn hóa IP qua `normalizeClientIp`: gom toàn bộ địa chỉ IPv6 về tiền tố `/64` (`xxxx:xxxx:xxxx:xxxx::/64`), chuyển IPv4-mapped IPv6 (`::ffff:a.b.c.d`) về IPv4 thuần.
  2. Dùng **Upstash Redis REST `/pipeline`** trong 1 HTTP round-trip duy nhất (`["INCR", key]`, `["PEXPIRE", key, windowMs, "NX"]`, `["PTTL", key]`) với timeout `2000ms` — `PEXPIRE ... NX` đảm bảo TTL chỉ đặt 1 lần, tránh reset cửa sổ trượt vô hạn.
  3. **Fail-Open Fallback:** Nếu chưa cấu hình Upstash hoặc Upstash gặp sự cố/timeout, tự động fallback về bộ đếm sliding-window in-memory có giới hạn bộ nhớ (`MAX_STORE_SIZE = 5000`) và ghi cảnh báo qua `logger.warn`.
- **Phương án bị loại:** TCP Redis client (`ioredis`) — không tương thích Edge Runtime và gây phình connection pool trên serverless.
- **Đánh đổi:**
  - *Ưu điểm:* Hoạt động đồng nhất trên Serverless & Docker, chỉ tốn 1 HTTP call, không bao giờ làm chết API khi Redis sự cố.
  - *Nhược điểm:* Chế độ Redis dùng fixed-window (có thể cho phép burst nhỏ ở ranh giới cửa sổ), chấp nhận được cho mục tiêu chống brute-force/spam.

---

## ADR-009: Centralized Fail-Safe `AuditLog` & Logger Secret Redaction

- **Bối cảnh:** Nền tảng quản trị có nhiều thao tác nhạy cảm (cập nhật đơn hàng, tạo/sửa coupon, phân quyền RBAC, đăng xuất toàn bộ thiết bị). Đồng thời log ứng dụng có nguy cơ rò rỉ mật khẩu, JWT, OTP hoặc DSN trong URL.
- **Quyết định:**
  1. **`AuditLog` tập trung (`src/lib/audit.ts`):** Mọi mutation quan trọng gọi `recordAuditLog(...)` ghi nhận `actorId`, `actorEmail`, `actorRole`, `action`, `targetType`, `targetId`, `meta` (JSONB đã redact), `ip`, và `requestId`. Thiết kế **fail-safe** (bọc `try/catch`, không bao giờ throw làm hỏng nghiệp vụ chính nếu DB audit trục trặc).
  2. **Structured JSON Logger (`src/lib/logger.ts`):** Redact đệ quy (tối đa 10 tầng, chống circular reference) mọi key nhạy cảm (`password`, `secret`, `token`, `authorization`, `cookie`, `otp`, `jwt`, `dsn`), credentials trong URL (`protocol://user:pass@`), query params nhạy cảm (`?token=`, `?code=`, `?key=`) và `Bearer ...` token. Hỗ trợ `withRequestContext(requestId)` để truy vết xuyên dịch vụ.
- **Phương án bị loại:** Ghi `console.log` tự do hoặc dùng DB trigger để audit (DB trigger không biết `actorEmail`, `requestId`, `ip` ở tầng HTTP).
- **Đánh đổi:**
  - *Ưu điểm:* Truy vết đầy đủ ai đã làm gì, khi nào, từ IP nào; loại trừ nguy cơ rò rỉ secret ra log production.
  - *Nhược điểm:* Nếu DB audit gặp lỗi nhất thời, bản ghi audit có thể bị bỏ qua (được log cảnh báo `warn` để theo dõi).

---

## ADR-010: 4MB Serverless Upload Cap Single Source of Truth + Magic-Bytes Verification

- **Bối cảnh:** Vercel Serverless Functions giới hạn body payload tối đa `4.5 MB`. Nếu frontend và backend kiểm tra dung lượng lệch nhau, người dùng sẽ gặp lỗi `413 Payload Too Large` khó hiểu. Ngoài ra, chỉ tin `file.type` (MIME header) dễ bị giả mạo file thực thi.
- **Quyết định:**
  1. Đặt **Single Source of Truth** tại `src/lib/upload-limits.ts` (`MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024`, `MAX_IMAGE_UPLOAD_LABEL = "4MB"`) dùng chung cho cả Client pre-upload validator lẫn `/api/upload`.
  2. Kiểm tra **Magic Bytes** thực tế của buffer (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WebP `RIFF....WEBP`, GIF `GIF87a`/`GIF89a`), từ chối SVG/HTML để chặn Stored XSS.
  3. Lưu ảnh lên **Cloudinary** khi cấu hình `CLOUDINARY_URL`, fallback lưu cục bộ vào `public/uploads` (kèm CSP sandbox) khi chạy dev/Docker.
- **Phương án bị loại:** Presigned direct-to-S3 upload — tăng độ phức tạp cấu hình AWS IAM/CORS không cần thiết cho quy mô ảnh tour/review ≤ 4 MB.
- **Đánh đổi:**
  - *Ưu điểm:* Đơn giản, nhất quán 100% giữa UI và API, không bao giờ đụng trần 4.5 MB của Vercel.
  - *Nhược điểm:* Không phù hợp nếu sau này cần upload video dài (> 4 MB) — khi đó sẽ mở rộng sang Cloudinary signed direct upload.

---

## ADR-011: Zero-Cost Optional `@sentry/nextjs` Dynamic Instrumentation + Split Health Probes + SIGTERM Exit-0

- **Bối cảnh:** Trong môi trường container/orchestrator (Docker Compose, Kubernetes, Fly.io), liveness probe không được chạm DB (tránh restart container hàng loạt khi DB lag tạm thời), và quá trình dừng container cần thoát mã `0` sạch sẽ để không báo động giả. Đồng thời, gói `@sentry/nextjs` không được làm phình runtime hoặc bắt buộc phải có DSN mới chạy được.
- **Quyết định:**
  1. **Tách đôi Health Probes:**
     - `GET /api/healthz` (**Liveness**): Zero DB/network I/O, chỉ kiểm tra cờ `isShuttingDown()` và trả `200 OK` (hoặc `503 draining`). Được dùng trong `Dockerfile HEALTHCHECK`.
     - `GET /api/health` (**Readiness**): Kiểm tra `isShuttingDown()` + thực thi `SELECT 1` đo `dbLatencyMs`, trả `503` khi DB lỗi hoặc đang draining. Được dùng trong `docker-compose.yml`.
  2. **SIGTERM Exit-0 Entrypoint (`scripts/docker-entrypoint.mjs` + `src/instrumentation.ts`):** Bắt `SIGTERM`/`SIGINT`, bật cờ draining tức thì để probe trả `503`, chuyển tín hiệu sang tiến trình con `server.js`, chờ tối đa `SHUTDOWN_GRACE_MS` (8000ms) và thoát sạch với mã `0`.
  3. **Optional Sentry (`src/instrumentation.ts` & `next.config.mjs`):** Chỉ `await import("@sentry/nextjs")` khi có `SENTRY_DSN` (và chỉ bọc `withSentryConfig` lúc build khi có `SENTRY_AUTH_TOKEN`), tắt toàn bộ PII mặc định (`dataCollection`) và redact header/cookie/URL qua `beforeSend`.
- **Phương án bị loại:** Gộp chung 1 endpoint `/api/health` cho cả liveness & readiness, hoặc khởi tạo Sentry tĩnh ở top-level.
- **Đánh đổi:**
  - *Ưu điểm:* Zero-overhead khi không cấu hình Sentry; zero-downtime deployment chuẩn SRE; không dính restart loop khi DB chập chờn.
  - *Nhược điểm:* Cần duy trì script `docker-entrypoint.mjs` nhỏ (110 dòng) bao quanh `server.js`.

---

## ADR-012: Gemini Interactions API SSE Fallback Chain → Heuristic NLP & Denormalized Review Summary

- **Bối cảnh:** Trợ lý AI du lịch cần tư vấn đúng giá tour, lịch khởi hành và chính sách thực tế (tránh bịa dữ liệu / hallucination), phản hồi theo thời gian thực để giảm cảm giác chờ (TTFT thấp), đồng thời vẫn phải hoạt động ổn định khi thiếu `GEMINI_API_KEY` hoặc hết quota model. Trang chi tiết tour cũng cần hiển thị điểm đánh giá trung bình & tóm tắt AI mà không tốn chi phí gọi LLM hoặc `GROUP BY` mỗi lần tải trang.
- **Quyết định:**
  1. **`@google/genai` Interactions API + SSE Streaming (`src/lib/ai/`, `src/lib/ai-tools/`, `src/app/api/client/ai/chat/route.ts`):** Sử dụng SDK `@google/genai` với `client.interactions.create({ store: false, stream: true, ... })` (tắt lưu hội thoại phía Google bằng `store: false` cho các lời gọi JSON/stateless và dùng `previous_interaction_id` trong vòng lặp tool calling), đẩy luồng **Server-Sent Events (SSE)** với 3 loại sự kiện chuẩn hóa (`status` khi gọi tool, `delta` từng mảnh văn bản, `done` kèm danh sách tour đề xuất) cùng bộ tool truy vấn DB thực tế (`search_tours`, `get_tour_details`, `get_departures_quote`, `compare_tours`, `get_policies`...).
  2. **Chuỗi Fallback Model → Heuristic NLP (`src/lib/ai/gemini-client.ts`, `src/lib/ai/fallback.ts`):** Thử tuần tự chuỗi model **`gemini-3.5-flash-lite` → `gemini-4-hydrogen` → `gemini-3.1-flash-lite`** (có thể ghi đè model đầu qua `GEMINI_MODEL`). Nếu thiếu API key, lỗi quota hoặc timeout, hệ thống tự động hạ cấp mượt sang **Heuristic NLP Engine** vẫn tìm tour và trả lời có căn cứ từ DB.
  3. **Denormalized Review Summaries (`src/lib/review-service.ts`):** Lưu trực tiếp `ratingAvg`, `reviewCount` và `aiReviewSummary` (JSON) lên bảng `Tour`, chỉ tính lại bất đồng bộ khi có review mới / sửa / xóa hoặc Admin bấm tái tạo.
- **Phương án bị loại:** Gọi `generateContent` unary không stream (TTFT chậm 3–6 giây), chỉ gắn cứng 1 model duy nhất (dễ chết khi rate-limit/deprecate), hoặc tính `AVG(rating)` và gọi LLM tổng hợp theo thời gian thực mỗi khi người dùng mở `/tours/[slug]`.
- **Đánh đổi:**
  - *Ưu điểm:* Phản hồi token đầu tiên nhanh qua SSE (`delta`/`status`/`done`), dữ liệu tour/giá luôn grounded từ DB, không bao giờ "chết trắng" ở môi trường offline/CI nhờ Heuristic fallback, và trang `/tours/[slug]` đọc O(1) từ cột denormalized + cache.
  - *Nhược điểm:* Cần duy trì parser SSE tích lũy tool calls song song với fallback unary (`src/lib/ai/gemini-stream.ts`), và đảm bảo mọi nhánh ghi review đều đồng bộ lại `ratingAvg` & `reviewCount`.
