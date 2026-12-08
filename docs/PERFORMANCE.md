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

### 1.3. Trạng Thái Chạy Thực Tế & Cách Tái Lập (Reproduce)

> **Lưu ý trung thực (No Fabricated Benchmarks):** Tại thời điểm sinh tài liệu này, Docker Desktop daemon không chạy trên máy build nên không thể khởi chạy container `postgres:16-alpine` cục bộ để ghi số liệu `Execution Time (ms)` thực tế (và tuyệt đối không chạy benchmark vào Neon Production DB). Script `scripts/benchmark.ts` đã được kiểm chứng biên dịch sạch 100% qua `npx tsc --noEmit`.

Để tự chạy và ghi nhận số liệu `EXPLAIN (ANALYZE, BUFFERS)` thực tế trên máy cục bộ có Docker:

```bash
# 1. Khởi chạy PostgreSQL 16 cục bộ qua Docker Compose
docker compose up -d postgres

# 2. Chạy versioned migrations vào local DB
DATABASE_URL="postgresql://travelvn:travelvn@127.0.0.1:5432/travelvn?schema=public" npx prisma migrate deploy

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
| 11 | `LoyaltyTransaction` | `id (PK)`, `(userId, orderId, type)` | `(userId, createdAt)` | Sổ cái điểm bất biến chống trùng & lịch sử điểm |
| 12 | `WishlistItem` | `id (PK)`, `(userId, tourId)` | `(userId, createdAt)` | Toggle yêu thích O(1) & phân trang wishlist |
| 13 | `PaymentWebhookLog` | `id (PK)`, `eventId` | `(orderCode, createdAt)` | Idempotency webhook tức thì & audit log theo mã đơn |
| 14 | `Review` | `id (PK)` | `(tourId, deleted, status, createdAt)`, `(userId, tourId)` | Tải review trang chi tiết tour & kiểm tra user đã review |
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
2. **Migrations (`DIRECT_URL` hoặc chạy migration ngoài pooler):** Khi chạy `prisma migrate deploy` trong CI/CD hoặc release hook, sử dụng kết nối trực tiếp (non-pooler) vì PostgreSQL advisory lock của Prisma Migrate cần session-level connection.
3. **Prisma Singleton (`src/lib/prisma.ts`):** Gắn `PrismaClient` vào `globalThis` ở môi trường development để tránh rò rỉ connection pool mỗi lần Next.js Hot Module Replacement (HMR) reload.
