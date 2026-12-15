# Đặc Tả Kỹ Thuật Hệ Thống (System Specifications) — TravelVN (`VN.TRAVEL`)

Tài liệu này mô tả đặc tả kỹ thuật đầy đủ của nền tảng đặt tour du lịch trực tuyến (Mini-OTA) **TravelVN (`VN.TRAVEL`)**, bao gồm Tech Stack, Mô hình Dữ liệu PostgreSQL/Prisma, Ma trận 85 API Route Handlers, Pipeline Bảo mật Đa tầng, Chiến lược Caching và Kiến trúc SRE/Observability.

---

## 1. Tech Stack & Phiên Bản

| Tầng | Công nghệ | Phiên bản (`package.json`) | Vai trò chính |
| --- | --- | --- | --- |
| **Framework** | Next.js (App Router) | `^15.5.29` | Full-stack RSC, Route Handlers, Edge Middleware, Standalone Build |
| **UI Library** | React / React DOM | `^19.0.0` | Server & Client Components |
| **Ngôn ngữ** | TypeScript (`strict: true`) | `^5.7.3` | An toàn kiểu end-to-end |
| **Styling** | Tailwind CSS + `clsx` + `tailwind-merge` + `lucide-react` | `^3.4.17` | Design System responsive & icon |
| **ORM & Database** | Prisma ORM + PostgreSQL | `^6.5.0` / PG `16` | Versioned SQL Migrations (`migrate deploy`), Row-level locking |
| **Validation** | Zod | `^4.6.7` | Schema validation cho API & cấu hình |
| **Auth & Crypto** | `jose` (HS256 JWT) + `bcryptjs` + Web Crypto / Node `crypto` | `^6.3.1` / `^3.0.2` | Dual-Portal JWT, OTP SHA-256, HMAC-SHA256 Webhook |
| **Rate Limit** | Upstash Redis REST (`/pipeline`) + Bounded In-Memory Fallback | Native `fetch` | Atomic `INCR` + `PEXPIRE NX` + IPv6 `/64` |
| **Observability** | `@sentry/nextjs` (Optional Dynamic) + Structured JSON Logger | `^11.26.0` | Error tracking, secret redaction, `X-Request-Id` |
| **AI & Media** | `@google/genai` Interactions API (SSE Streaming + Tool Calling) + Cloudinary + `qrcode` + Resend | `^3.9.0` | Trợ lý AI streaming, kiểm duyệt review, lưu ảnh, e-Voucher QR, Email |
| **Quality & Testing** | ESLint 10 (0 warnings) + Vitest 5 (V8 Coverage, 141 tests) + Playwright + 5-Tier E2E (`scripts/e2e/`) | — | Typecheck, Unit, Security Contract, Browser E2E & Adversarial QA |
| **Container & Hosting** | Docker Multi-stage (`node:22-alpine`) + Docker Compose + Vercel (`sin1`) | — | Non-root user `nextjs`, `HEALTHCHECK`, SIGTERM Exit-0 |

---

## 2. Đặc Tả Cơ Sở Dữ Liệu (PostgreSQL + Prisma)

File nguồn: [`prisma/schema.prisma`](../prisma/schema.prisma). Hệ thống gồm **9 Enums** (`RecordStatus`, `OrderStatus`, `PaymentMethod`, `PaymentStatus`, `RefundStatus`, `ContactStatus`, `ContactType`, `CouponDiscountType`, `CancelRequestStatus`) và **19 Models** (18 bảng nghiệp vụ cốt lõi + `WebsiteInfo` singleton):

| Nhóm | Model | Chức năng & Điểm nhấn thiết kế |
| --- | --- | --- |
| **Catalog & Inventory** | `Category` | Cây danh mục đa cấp (`parentId` self-relation), soft-delete + audit (`createdById`, `updatedById`, `deletedById`). |
| | `Tour` | Thông tin tour, lịch trình JSON, điểm đón, visa, denormalized `ratingAvg`, `reviewCount`, `aiReviewSummary`. |
| | `TourDeparture` | Tách nhiều ngày khởi hành theo từng tour: chuyến bay đi/về, phụ thu phòng đơn, tồn chỗ tách nhóm (`stockAdult`, `stockChild`, `stockBaby`). |
| **Checkout & Payment** | `Order` | Đơn hàng OTA: giữ chỗ 15 phút (`expiresAt`), `couponCode`, `pointsRedeemed`/`pointsEarned`, `refundStatus`, `vatInvoice`, `cancelRequestStatus`, cờ gửi email vòng đời. |
| | `OrderItem` | Snapshot giá & thông tin chuyến khởi hành + danh sách hành khách (`passengers` JSON) tại thời điểm đặt. |
| | `PaymentWebhookLog` | Nhật ký webhook SePay/VietQR với `eventId @unique` đảm bảo idempotency tuyệt đối. |
| | `Coupon` | Mã giảm giá (`FIXED`/`PERCENT`), giới hạn lượt dùng (`usageLimit`/`usedCount`), giới hạn hạng thành viên (`minTier`), phạm vi tour/danh mục. |
| **Member Retention** | `User` | Tài khoản khách hàng (`CREDENTIALS` hoặc `GOOGLE` OAuth), `tokenVersion` (thu hồi phiên), `loyaltyPoints`, `lifetimePoints`. |
| | `SavedTraveler` | Sổ hành khách đi cùng để tự động điền khi đặt tour. |
| | `LoyaltyTransaction` | Sổ cái điểm thưởng bất biến với `@@unique([userId, orderId, type])` chống cộng/trừ trùng. |
| | `WishlistItem` | Danh sách tour yêu thích (`@@unique([userId, tourId])`). |
| **Content & Engagement** | `Review` | Đánh giá kèm ảnh, gắn nhãn `isVerifiedBooking`, `aiSentiment`, phản hồi của Admin (`adminReply`). |
| | `NewsArticle` | CMS tin tức/cẩm nang du lịch, lượt xem, bài nổi bật, điểm đến liên quan. |
| | `Contact` | Tiếp nhận `NEWSLETTER`, `TOUR_INQUIRY`, `CALLBACK` kèm trạng thái xử lý của Admin. |
| **Admin RBAC & Security** | `Role` | Vai trò quản trị với danh sách `permissions` JSON. |
| | `AdminAccount` | Tài khoản quản trị viên tách biệt hoàn toàn với `User`, có `tokenVersion` hỗ trợ `logout-all`. |
| | `ForgotPassword` | Lưu hash SHA-256 của OTP 6 số kèm `expiresAt` (tách namespace `admin` vs `client`). |
| | `AuditLog` | Nhật ký kiểm toán tập trung (`actorId`, `actorEmail`, `actorRole`, `action`, `targetType`, `targetId`, `meta` JSONB đã redact, `ip`, `requestId`). |
| **Configuration** | `WebsiteInfo` | Bảng singleton (`id = "default"`) lưu tên thương hiệu, logo, favicon, hotline, địa chỉ. |

---

## 3. Ma Trận 85 API Route Handlers

Đặc tả chi tiết Request/Response/Schema nằm trong [`openapi.json`](../openapi.json) (đồng bộ 100% với 85 tệp `src/app/api/**/route.ts`).

| Phân hệ API | Số route | Các nhóm endpoint tiêu biểu | Xác thực & Bảo vệ |
| --- | --- | --- | --- |
| **Health, Upload, Cron & Webhook** | 6 | `GET /api/healthz`, `GET /api/health`, `POST /api/upload`, `POST /api/webhooks/payment`, `GET /api/cron/expire-orders`, `GET /api/cron/lifecycle-emails` | Liveness/Readiness công khai; Webhook HMAC-SHA256; Cron Bearer `CRON_SECRET`; Upload Auth + Magic Bytes + 4MB cap |
| **Client Auth** | 9 | `/api/client/auth/{register,login,logout,me,forgot-password,otp-password,reset-password}`, `/api/client/auth/oauth/{provider}[/callback]` | `client_token` (`JWT_SECRET`), `client_reset_token`, `oauth_state`, Rate limit |
| **Client Account (Member)** | 8 | `/api/client/account/{profile,change-password,logout-all,loyalty}`, `/orders`, `/orders/{id}/{cancel,cancel-request}`, `/travelers[/{id}]` | `client_token` + kiểm tra `tokenVersion` & `pwdSig` |
| **Client Catalog, Reviews & News** | 9 | `/api/client/categories`, `/api/client/tours[/{slug},/suggest]`, `/tours/{slug}/reviews[/{reviewId}]`, `/api/client/news[/{slug}]`, `/api/client/contacts` | Công khai (`unstable_cache` cho GET); POST/DELETE yêu cầu auth + AI Moderation |
| **Client Cart, Coupons, Orders & AI** | 9 | `/api/client/cart/validate`, `/api/client/coupons/validate`, `/api/client/orders[/{code}/status,/{code}/cancel,/claim,/lookup]`, `/api/client/wishlist`, `/api/client/ai/chat` | Atomic stock hold 15m; Lookup rate-limited (10 req / 5m); AI Tool Calling |
| **Admin Auth, Profile & Dashboard** | 10 | `/api/admin/auth/{login,logout,forgot-password,otp-password,reset-password}`, `/api/admin/profile[/change-password,/logout-all]`, `/api/admin/{dashboard,notifications}` | `admin_token` (`ADMIN_JWT_SECRET`) + `X-Robots-Tag: noindex` |
| **Admin Catalog (Categories, Tours, Departures)** | 12 | `/api/admin/categories[/{id},/bulk]`, `/api/admin/tours[/{id},/bulk,/{id}/restore,/{id}/permanent,/{id}/departures[/{depId}]]`, `/api/admin/departures[/{depId}/manifest]` | `requireAdmin(<permission>)` + `revalidateTag` + `recordAuditLog` |
| **Admin Operations (Orders, Coupons, Users, Reviews, News, Contacts)** | 15 | `/api/admin/orders[/{id},/{id}/resend-voucher]`, `/api/admin/coupons[/{id}]`, `/api/admin/users[/{id},/{id}/points]`, `/api/admin/reviews[/{id}]`, `/api/admin/news[/{id}]`, `/api/admin/contacts[/{id}]` | RBAC chi tiết theo từng module + `recordAuditLog` |
| **Admin Settings, RBAC, Webhooks & Audit** | 7 | `/api/admin/settings/{accounts[/{id}],roles[/{id}],website-info,webhooks,audit-logs}` | Quyền quản trị cao cấp (`role_view`, `admin_view`...) + Audit Trail |

---

## 4. Pipeline Bảo Mật Đa Tầng (Defense-in-Depth)

1. **Edge Middleware (`src/middleware.ts`):**
   - Sinh `x-request-id` (hoặc giữ header hợp lệ từ proxy/Vercel) gắn vào cả request lẫn response.
   - **CSRF Origin & Fetch Metadata Guard:** Chặn `403` mọi request `POST`/`PUT`/`PATCH`/`DELETE` vào `/api/*` (trừ `/api/webhooks/*`, `/api/cron/*`) nếu `Sec-Fetch-Site: cross-site` hoặc `Origin` không khớp origin hợp lệ.
   - **Per-Request Nonce CSP:** Sinh nonce ngẫu nhiên cho mỗi page request với `script-src 'self' 'nonce-...' 'strict-dynamic'`, `frame-ancestors 'none'`, `object-src 'none'`.
   - **Admin Route Guard:** Bảo vệ sớm `/admin/*` ở Edge và gắn `X-Robots-Tag: noindex, nofollow`.
2. **HTTP Security Headers (`next.config.mjs`):**
   - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy`.
   - Sandbox CSP riêng cho `/uploads/:path*` (`default-src 'none'; img-src 'self'; sandbox`) và `/api/:path*` (`default-src 'none'; frame-ancestors 'none'`).
3. **Dual-Portal Cryptographic Auth (`src/lib/jwt.ts`):**
   - Tách khóa ký `ADMIN_JWT_SECRET` (Admin) và `JWT_SECRET` (Client), thuật toán `HS256`, `HttpOnly` + `SameSite=Lax` cookie.
   - Vô hiệu hóa tức thì trên mọi thiết bị bằng `tokenVersion` (`/logout-all`) và `pwdSig` (đổi/đặt lại mật khẩu).
4. **Distributed Rate Limiting (`src/lib/rate-limit.ts`):**
   - Chuẩn hóa địa chỉ IPv6 về `/64` chống xoay hậu tố; Upstash Redis REST pipeline `INCR` + `PEXPIRE NX` + `PTTL` (timeout `2000ms`), tự động fallback về bounded in-memory sliding window (`MAX_STORE_SIZE = 5000`).
5. **Upload Hardening (`src/lib/upload-limits.ts`, `src/lib/storage.ts`):**
   - Trần thống nhất `4MB` (`MAX_IMAGE_UPLOAD_BYTES`) dưới ngưỡng `4.5MB` của Vercel Serverless; xác thực Magic Bytes (JPEG/PNG/WebP/GIF), chặn SVG/HTML.
6. **Audit & Secret Redaction (`src/lib/audit.ts`, `src/lib/logger.ts`):**
   - Tự động redact `password`, `secret`, `token`, `authorization`, `cookie`, `otp`, `jwt`, `dsn`, URL userinfo và query params nhạy cảm trong cả JSON log lẫn `AuditLog.meta`.

---

## 5. Caching & SRE Observability

- **Cache Tags (`src/lib/cache-tags.ts`):** `client-shell`, `client-tours`, `client-news` với `unstable_cache` + `revalidateTag` tức thời khi Admin cập nhật dữ liệu.
- **Liveness vs Readiness Probes:**
  - `GET /api/healthz`: Zero DB I/O, trả `200 { status: "ok", uptimeSec, timestamp }` hoặc `503 { status: "draining" }` khi nhận `SIGTERM`.
  - `GET /api/health`: Kiểm tra trạng thái draining + thực thi `SELECT 1` đo `dbLatencyMs`, trả `503` nếu DB mất kết nối.
- **Graceful Shutdown (`scripts/docker-entrypoint.mjs` + `src/instrumentation.ts`):** Bắt `SIGTERM`/`SIGINT`, bật cờ draining tức thì để Load Balancer ngắt lưu lượng mới, chờ tiến trình `server.js` xả hết request đang chạy (tối đa `8000ms`) và thoát sạch với mã `0`.
- **Optional Sentry (`src/instrumentation.ts`):** Nạp động `@sentry/nextjs` chỉ khi có `SENTRY_DSN`, tắt mặc định thu thập PII (`dataCollection`) và lọc header/cookie/URL qua `beforeSend`.
