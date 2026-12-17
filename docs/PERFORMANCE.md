# Báo Cáo Hiệu Năng & Tối Ưu Cơ Sở Dữ Liệu — TravelVN (`VN.TRAVEL`)

Tài liệu này mô tả chiến lược tối ưu hiệu năng end-to-end của **TravelVN** từ tầng PostgreSQL (`EXPLAIN (ANALYZE, BUFFERS)` + Ma trận Index 18 bảng), tầng Next.js Cache Tag, kích thước Bundle cho tới quản trị Connection Pooling trên môi trường Serverless (Neon + Vercel).

---

## 1. Bộ Benchmark PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)`

### 1.1. Công cụ & An toàn dữ liệu
Script benchmark đặt tại [`scripts/benchmark.ts`](../scripts/benchmark.ts), được thiết kế với **cơ chế bảo vệ Production DB nghiêm ngặt**:
- **Localhost Safety Guard:** Mặc định **từ chối chạy** nếu `DATABASE_URL` trỏ tới bất kỳ host nào ngoài `localhost`, `127.0.0.1`, `::1`, `postgres` (chặn tuyệt đối nguy cơ seed nhầm dữ liệu benchmark vào Neon Production). Chỉ cho phép vượt rào khi truyền tường minh cờ `--allow-remote`.
- **Cô lập & Tự động dọn dẹp:** Mọi bản ghi benchmark đều gắn tiền tố `BENCH_` và được tự động xóa sạch trong khối `finally` sau khi đo xong (trừ khi truyền `--keep-data`).
- **3 mức quy mô (`--scale`):**
  - `small`: 200 tours, 1.000 departures, 1.000 orders, 500 webhook logs, 500 audit logs.
  - `medium` *(mặc định)*: 1.000 tours, 5.000 departures, 5.000 orders, 2.000 webhook logs, 2.000 audit logs.
  - `large`: 5.000 tours, 25.000 departures, 25.000 orders, 10.000 webhook logs, 10.000 audit logs.

### 1.2. 6 Truy Vấn OTA Cốt Lõi Được Đo Đạc

| Mã | Truy vấn OTA cốt lõi | Index mục tiêu trong `prisma/schema.prisma` |
| --- | --- | --- |
| **Q1** | **Catalog Multi-Filter (`Tour`):** `deleted = false AND status = 'ACTIVE' AND "priceNewAdult" BETWEEN $1 AND $2 ORDER BY position ASC LIMIT 12` | `@@index([deleted, status, priceNewAdult])` / `@@index([deleted, status, position])` |
| **Q2** | **Departure Availability (`TourDeparture`):** `"tourId" = $1 AND status = 'ACTIVE' AND "departureDate" >= NOW() ORDER BY "departureDate" ASC` | `@@index([tourId, status, departureDate])` |
| **Q3** | **Expired Seat-Hold Sweep (`Order`):** `status = 'INITIAL' AND "paymentStatus" = 'UNPAID' AND "expiresAt" <= NOW() LIMIT 100` | `@@index([status, paymentStatus, expiresAt])` |
| **Q4** | **User Order History (`Order`):** `"userId" = $1 ORDER BY "createdAt" DESC LIMIT 20` | `@@index([userId, createdAt])` |
| **Q5** | **Webhook Idempotency & Order Lookup:** `PaymentWebhookLog.eventId = $1` JOIN `Order.code = $2` | `PaymentWebhookLog.eventId @unique` + `Order.code @unique` |
| **Q6** | **Admin AuditLog Feed (`AuditLog`):** `"targetType" = 'ORDER' ORDER BY "createdAt" DESC LIMIT 50` | `@@index([targetType, targetId, createdAt])` / `@@index([createdAt])` |

### 1.3. Kết Quả Đo Thực Tế & Cách Tái Lập (Reproduce)

- **Môi trường đo thực tế (`2026-12-08`):** `PostgreSQL 16.16 on x86_64-pc-linux-musl` (`postgres:16-alpine` qua Docker Compose local `127.0.0.1:5432`), schema đã chạy đầy đủ 2 versioned migrations (`20261208000000_baseline`, `20261208010000_audit_log_and_token_version`) + `ANALYZE`.

#### Mức `medium` (15.000 dòng: 1.000 tours · 5.000 departures · 5.000 orders · 2.000 webhooks · 2.000 audit logs)

| Query | Description | Scan Nodes | Buffers (Hit/Read) | Plan (ms) | Exec (ms) |
| --- | --- | --- | --- | --- | --- |
| Q1 | Catalog multi-filter (Tour) | `Index Scan(Tour_deleted_status_position_idx)` | 3 / 0 | 0.536 | 0.034 |
| Q2 | Departure availability lookup (TourDeparture) | `Bitmap Heap Scan(TourDeparture) -> Bitmap Index Scan(TourDeparture_tourId_status_departureDate_idx)` | 9 / 0 | 0.389 | 0.082 |
| Q3 | Expired unpaid seat-hold sweep (Order) | `Bitmap Heap Scan(Order) -> Bitmap Index Scan(Order_status_paymentStatus_expiresAt_idx)` | 29 / 0 | 0.397 | 0.098 |
| Q4 | User order history (Order) | `Bitmap Heap Scan(Order) -> Bitmap Index Scan(Order_userId_createdAt_idx)` | 27 / 0 | 0.190 | 0.103 |
| Q5 | Payment webhook idempotency & Order lookup | `Index Scan(PaymentWebhookLog_orderCode_createdAt_idx) -> Index Scan(Order_code_key)` | 6 / 0 | 0.379 | 0.058 |
| Q6 | Admin AuditLog feed by targetType | `Index Scan(AuditLog_createdAt_idx)` | 10 / 0 | 0.329 | 0.052 |

#### Mức `large` (75.000 dòng: 5.000 tours · 25.000 departures · 25.000 orders · 10.000 webhooks · 10.000 audit logs)

| Query | Description | Scan Nodes | Buffers (Hit/Read) | Plan (ms) | Exec (ms) |
| --- | --- | --- | --- | --- | --- |
| Q1 | Catalog multi-filter (Tour) | `Index Scan(Tour_deleted_status_position_idx)` | 3 / 0 | 1.217 | 0.080 |
| Q2 | Departure availability lookup (TourDeparture) | `Bitmap Heap Scan(TourDeparture) -> Bitmap Index Scan(TourDeparture_tourId_status_departureDate_idx)` | 9 / 0 | 0.474 | 0.103 |
| Q3 | Expired unpaid seat-hold sweep (Order) | `Bitmap Heap Scan(Order) -> Bitmap Index Scan(Order_status_paymentStatus_expiresAt_idx)` | 31 / 0 | 0.438 | 0.224 |
| Q4 | User order history (Order) | `Index Scan(Order_userId_createdAt_idx)` | 22 / 0 | 0.138 | 0.043 |
| Q5 | Payment webhook idempotency & Order lookup | `Index Scan(PaymentWebhookLog_orderCode_createdAt_idx) -> Index Scan(Order_code_key)` | 6 / 0 | 0.285 | 0.048 |
| Q6 | Admin AuditLog feed by targetType | `Index Scan(AuditLog_createdAt_idx)` | 10 / 0 | 0.311 | 0.046 |

- **Nhận xét kỹ thuật:**
  - **0 `Seq Scan` trên cả 6 truy vấn cốt lõi** ở cả hai quy mô `medium` (15k dòng) và `large` (75k dòng); toàn bộ `Execution Time` đều dưới **0.25 ms** với **0 disk read** (`Shared Read Blocks = 0`).
  - Khi tăng gấp 5× dữ liệu từ `medium` lên `large`, số buffer hit gần như giữ nguyên (`Q1`: 3 blocks, `Q2`: 9 blocks, `Q5`: 6 blocks, `Q6`: 10 blocks) nhờ cấu trúc B-Tree composite index đúng thứ tự *Leftmost Prefix*.
  - Ở `Q4` (`Order` theo `userId ORDER BY createdAt DESC LIMIT 20`), khi bảng đạt 25.000 đơn, PostgreSQL planner tự chuyển từ `Bitmap Heap Scan` sang `Index Scan(Order_userId_createdAt_idx)` trực tiếp, kéo `Exec Time` xuống còn **0.043 ms**.

Để tự chạy và tái lập số liệu `EXPLAIN (ANALYZE, BUFFERS)` thực tế trên máy cục bộ có Docker:

```bash
# 1. Khởi chạy PostgreSQL 16 cục bộ qua Docker Compose
docker compose up -d postgres

# 2. Chạy versioned migrations vào local DB
DATABASE_URL="postgresql://travelvn:travelvn@127.0.0.1:5432/travelvn?schema=public" \
DIRECT_URL="postgresql://travelvn:travelvn@127.0.0.1:5432/travelvn?schema=public" \
npx prisma migrate deploy

# 3. Chạy benchmark ở quy mô medium (tự seed, chạy ANALYZE, đo 6 query, và dọn sạch)
DATABASE_URL="postgresql://travelvn:travelvn@127.0.0.1:5432/travelvn?schema=public" npx tsx scripts/benchmark.ts --scale=medium

# Hoặc dùng npm script (sau khi cấu hình DATABASE_URL trỏ tới local Postgres):
npm run benchmark
```

Đầu ra sẽ in bảng Markdown chuẩn gồm: **Scan Nodes** (`Index Scan` / `Bitmap Index Scan` / `Index Only Scan` vs `Seq Scan`), **Shared Buffers (Hit / Read)**, **Planning Time (ms)** và **Execution Time (ms)**.

---

## 2. Ma Trận Index Toàn Diện Trên 18 Bảng PostgreSQL

Toàn bộ index trong [`prisma/schema.prisma`](../prisma/schema.prisma) được thiết kế theo nguyên tắc **Leftmost Prefix** (cột lọc đẳng thức `=` đứng trước, cột khoảng `BETWEEN`/`>=`/`<=` hoặc `ORDER BY` đứng cuối):

| # | Model (Table) | Unique Indexes | Secondary / Composite Indexes | Mục đích truy vấn chính |
| --- | --- | --- | --- | --- |
| 1 | `Category` | `id (PK)`, `slug` | `(deleted, status, position)`, `(parentId)` | Dựng cây danh mục Storefront & lọc theo cha |
| 2 | `Tour` | `id (PK)`, `code`, `slug` | `(deleted, status, position)`, `(deleted, status, priceNewAdult)`, `(deleted, status, createdAt)`, `(categoryId)` | Catalog đa bộ lọc, sắp xếp vị trí/giá/mới nhất |
| 3 | `TourDeparture` | `id (PK)`, `code` | `(tourId, status, departureDate)`, `(departureDate, departureLocation)` | Lịch khởi hành theo tour & điều hành đoàn theo ngày/nơi đi |
| 4 | `Order` | `id (PK)`, `code` | `(deleted, status, createdAt)`, `(userId, createdAt)`, `(email, createdAt)`, `(couponCode)`, `(status, paymentStatus, expiresAt)`, `(paymentRef)` | Admin listing, lịch sử đơn user/guest, quét giữ chỗ hết hạn 15m, đối soát thanh toán |
| 5 | `OrderItem` | `id (PK)` | `(orderId)` | Load nhanh chi tiết dòng đơn khi xem/hủy/xuất voucher |
| 6 | `Role` | `id (PK)` | *(Bảng nhỏ < 20 dòng)* | Tra cứu quyền RBAC theo `roleId` |
| 7 | `AdminAccount` | `id (PK)`, `email` | *(Tra cứu qua PK/email unique)* | Xác thực Admin, kiểm tra `tokenVersion` |
| 8 | `ForgotPassword` | `id (PK)` | `(email, otp)` | Xác thực OTP khôi phục mật khẩu theo scope+email |
| 9 | `User` | `id (PK)`, `email` | *(Tra cứu qua PK/email unique)* | Đăng nhập, kiểm tra `tokenVersion`, loyalty balance |
| 10 | `SavedTraveler` | `id (PK)` | `(userId, createdAt)` | Danh sách hành khách đã lưu của thành viên |
| 11 | `LoyaltyTransaction` | `id (PK)`, `(userId, orderId, type, seq)` | `(userId, createdAt)` | Sổ cái điểm append-only bất biến (`seq` + bút toán bù trừ `ORDER_REDEEM_RECLAIM`) & lịch sử điểm |
| 12 | `WishlistItem` | `id (PK)`, `(userId, tourId)` | `(userId, createdAt)` | Toggle yêu thích O(1) & phân trang wishlist |
| 13 | `PaymentWebhookLog` | `id (PK)`, `eventId` | `(orderCode, createdAt)` | Idempotency webhook tức thì & audit log theo mã đơn |
| 14 | `Review` | `id (PK)`, `Review_userId_tourId_active_key` (`(userId, tourId) WHERE deleted = false`) | `(tourId, deleted, status, createdAt)`, `(userId, tourId)` | Chống tạo trùng review active (partial unique index), tải review trang chi tiết tour & kiểm tra user đã review |
| 15 | `Contact` | `id (PK)` | `(deleted, type, status, createdAt)` | Quản trị danh sách tư vấn / newsletter / callback |
| 16 | `WebsiteInfo` | `id (PK, "default")` | *(Singleton 1 dòng)* | Thông tin thương hiệu & cấu hình chung |
| 17 | `Coupon` | `id (PK)`, `code` | `(deleted, active, code)`, `(expiresAt)` | Validate mã giảm giá ở checkout & lọc coupon còn hạn |
| 18 | `NewsArticle` | `id (PK)`, `slug` | `(deleted, status, featured, publishedAt)`, `(category)` | Cẩm nang du lịch nổi bật & lọc theo chuyên mục |
| 19* | `AuditLog` | `id (PK)` | `(createdAt)`, `(actorId, createdAt)`, `(targetType, targetId, createdAt)`, `(action, createdAt)` | Nhật ký kiểm toán phân trang & lọc đa tiêu chí |

> *Ghi chú:* Tổng cộng `prisma/schema.prisma` chứa **19 models** (18 bảng nghiệp vụ cốt lõi + `WebsiteInfo` singleton cấu hình).

---

## 3. Chiến Lược Next.js Cache & On-Demand Revalidation

TravelVN kết hợp `unstable_cache` (Server-side Data Cache) với **Tag-Based Invalidation** định nghĩa tập trung tại [`src/lib/cache-tags.ts`](../src/lib/cache-tags.ts):

| Cache Tag | Dữ liệu được cache | Khi nào gọi `revalidateTag` |
| --- | --- | --- |
| `client-shell` | Cấu hình `WebsiteInfo` (logo, hotline, tên thương hiệu) & cây `Category` cho Header/Footer | Admin cập nhật Website Info hoặc CRUD/bulk Danh mục |
| `client-tours` | Danh sách Tour nổi bật, Catalog lọc cơ bản, chi tiết Tour công khai | Admin tạo/sửa/xóa/khôi phục Tour, cập nhật Departure, hoặc khi `ratingAvg`/`aiReviewSummary` thay đổi |
| `client-news` | Bài viết cẩm nang du lịch nổi bật & danh sách tin tức | Admin CRUD bài viết News CMS |

- **Lợi ích:** Giảm mạnh số lượt query lặp lại vào Neon PostgreSQL cho traffic đọc công khai (chiếm > 90% lưu lượng OTA), trong khi Admin sửa dữ liệu vẫn phản ánh tức thì trên Storefront mà không phải chờ hết TTL.
- **Denormalization bổ trợ:** `Tour.ratingAvg`, `Tour.reviewCount` và `Tour.aiReviewSummary` được lưu sẵn trên bảng `Tour`, giúp trang `/tours/[slug]` không phải chạy `AVG()` hay gọi Gemini API lúc đọc.

---

## 4. Tối Ưu Bundle Size & Rendering

- **First Load JS chia sẻ:** ~**103 kB** (nhờ tận dụng React Server Components mặc định trong Next.js 15 App Router, chỉ đánh dấu `"use client"` ở các đảo tương tác như bộ lọc, lịch khởi hành, checkout, Admin CRUD).
- **Dynamic Optional Instrumentation:** `@sentry/nextjs` chỉ được `await import(...)` động trong `src/instrumentation.ts` khi có `SENTRY_DSN`, tránh kéo SDK nặng vào cold start ở môi trường không dùng Sentry.
- **Image Optimization (`next.config.mjs`):** Bật định dạng hiện đại `image/avif` và `image/webp` cùng whitelist `remotePatterns` (`images.unsplash.com`, `res.cloudinary.com`), và giới hạn upload ảnh `4MB` (`src/lib/upload-limits.ts`).
- **Region Pinning (`vercel.json`):** Ghim Serverless Functions về **`sin1` (Singapore)** để đồng vị trí địa lý với người dùng Việt Nam và Neon PostgreSQL khu vực Châu Á–TBD, giảm RTT xuống mức tối thiểu.

---

## 5. Hướng Dẫn Connection Pooling (Neon Serverless + Vercel)

Trên môi trường Serverless (nhiều lambda khởi chạy song song), kết nối trực tiếp không qua pooler rất dễ chạm ngưỡng `max_connections` của PostgreSQL:

1. **Runtime (`DATABASE_URL`):** Luôn dùng **Neon Pooled Connection String** (có hậu tố `-pooler` và tham số `?sslmode=require&pgbouncer=true&connection_limit=5`) để PgBouncer ở chế độ transaction pooling tái sử dụng kết nối hiệu quả.
2. **Migrations (`directUrl = env("DIRECT_URL")` trong `prisma/schema.prisma`):** `datasource db` đã cấu hình sẵn `directUrl = env("DIRECT_URL")` (Option A), giúp `prisma migrate deploy` trong CI/CD, Docker `migrator` và release hook tự động đi qua kết nối trực tiếp (non-pooler) vì PostgreSQL advisory lock của Prisma Migrate yêu cầu session-level connection, trong khi runtime vẫn dùng `DATABASE_URL` qua PgBouncer.
3. **Prisma Singleton (`src/lib/prisma.ts`):** Gắn `PrismaClient` vào `globalThis` ở môi trường development để tránh rò rỉ connection pool mỗi lần Next.js Hot Module Replacement (HMR) reload.
