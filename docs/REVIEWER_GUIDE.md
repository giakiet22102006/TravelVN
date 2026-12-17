# Hướng Dẫn Đánh Giá Kỹ Thuật (Reviewer Guide) — TravelVN (`VN.TRAVEL`)

Tài liệu này giúp Kỹ sư / Nhà tuyển dụng / Hội đồng kỹ thuật khởi chạy **TravelVN** trong **1 phút** bằng Docker Compose, nắm bắt toàn cảnh kiến trúc qua sơ đồ trực quan và kiểm chứng các điểm nhấn kỹ thuật cốt lõi trong **10 phút**.

---

## 1. Khởi Chạy 1 Phút Với Docker Compose

Yêu cầu: Đã cài **Docker** & **Docker Compose** (hoặc Node.js `>= 20` + PostgreSQL 16 nếu chạy trực tiếp).

```bash
# 1. Clone repo và tạo file môi trường mẫu
git clone https://github.com/giakietdev/TravelVN.git
cd TravelVN
cp .env.example .env

# 2. Sinh bí mật ngẫu nhiên dài >= 32 ký tự cho production runtime
# (src/instrumentation.ts gọi getValidatedEnv() sẽ chặn khởi động nếu dùng chuỗi yếu/placeholder)
cat <<EOF >> .env
POSTGRES_USER=travelvn
POSTGRES_PASSWORD=$(openssl rand -hex 16)
POSTGRES_DB=travelvn
JWT_SECRET=$(openssl rand -hex 32)
ADMIN_JWT_SECRET=$(openssl rand -hex 32)
PAYMENT_WEBHOOK_SECRET=$(openssl rand -hex 32)
EOF

# 3. Build & khởi chạy PostgreSQL 16 + Next.js 15 Standalone App
docker compose up -d --build

# 4. Chạy versioned migrations và nạp dữ liệu mẫu (Tour, Departures, RBAC, News, Coupons)
docker compose --profile tools run --rm migrator

# 5. Kiểm tra Liveness, Readiness probes & OpenAPI 3.0.3 spec
curl -fsS http://localhost:3000/api/healthz
curl -fsS http://localhost:3000/api/health
curl -fsS http://localhost:3000/openapi.json | head -c 200
```

**Tài khoản Demo sau khi seed:**
- **Admin Portal (`/admin/account/login`):** `levana@gmail.com` / `Admin@123` (hoặc `admin@vntravel.com` / `Admin@123`)
- **Client Storefront (`/login`):** `levana@gmail.com` / `Admin@123`. *(Lưu ý bảo mật: nút **Google OAuth Sandbox** (`minhanh.google@gmail.com`) bị cố ý vô hiệu hóa khi `NODE_ENV=production` trong Docker và chỉ khả dụng khi chạy local `npm run dev` kèm `ENABLE_OAUTH_SANDBOX=true`.)*

---

## 2. Kiến Trúc 4 Cổng Người Dùng (4-Portal Architecture)

```mermaid
flowchart LR
    subgraph P1["1. Public Storefront & AI"]
        S1["Trang chủ & Catalog (/tours)"]
        S2["Chi tiết Tour & Lịch khởi hành"]
        S3["Cẩm nang Du lịch (/news)"]
        S4["Trợ lý Gemini AI (Tool Calling)"]
    end

    subgraph P2["2. Member Retention Portal"]
        M1["Đăng nhập / Google OAuth / OTP"]
        M2["Đơn hàng & Yêu cầu Hủy/Hoàn tiền"]
        M3["Sổ điểm Loyalty (BRONZE/SILVER/GOLD)"]
        M4["Hành khách đã lưu & Wishlist"]
    end

    subgraph P3["3. Checkout & Payment Engine"]
        C1["Giữ chỗ nguyên tử 15 phút (TTL)"]
        C2["Áp Coupon DB + Quy đổi điểm"]
        C3["Webhook HMAC-SHA256 (SePay/VietQR)"]
        C4["e-Voucher QR & Email Resend"]
    end

    subgraph P4["4. Admin RBAC & SRE Portal"]
        A1["Dashboard Doanh thu & Điều hành Đoàn"]
        A2["CRUD Tour / Departures / Coupons / News"]
        A3["RBAC Roles & AuditLog tập trung"]
        A4["Probes (/healthz, /health) & Sentry"]
    end

    MW["Edge Middleware (Nonce CSP + Origin CSRF + X-Request-Id)"]
    DB[("PostgreSQL 16 + Prisma 6 (19 Models)")]
    CACHE["Next.js unstable_cache + Upstash Redis Rate Limit"]

    P1 --> MW
    P2 --> MW
    P3 --> MW
    P4 --> MW
    MW --> CACHE
    MW --> DB
```

---

## 3. Luồng Cốt Lõi: Atomic Seat Hold (15m) & Late-Payment Compensation

Đây là bài toán xử lý đồng thời (concurrency) khó nhất trong hệ thống OTA — ngăn chặn tuyệt đối bán quá chỗ (oversell) và xử lý an toàn trường hợp khách chuyển khoản muộn sau khi đơn đã hết hạn giữ chỗ:

```mermaid
sequenceDiagram
    actor Customer as Khách hàng
    participant API as Next.js API Route
    participant DB as PostgreSQL (Prisma TX)
    participant Bank as Payment Webhook (SePay/VietQR)

    Customer->>API: POST /api/client/orders (chọn Departure + số khách)
    API->>DB: BEGIN TX -> updateMany TourDeparture (WHERE stock >= qty)
    alt Hết chỗ (count = 0)
        DB-->>API: ROLLBACK
        API-->>Customer: 409 Conflict (Không đủ chỗ)
    else Đủ chỗ
        API->>DB: INSERT Order (INITIAL, UNPAID, expiresAt = +15m) + OrderItems
        DB-->>API: COMMIT
        API-->>Customer: 201 Created + Mã VietQR & đếm ngược 15 phút
    end

    Note over API,DB: Quá 15 phút chưa thanh toán -> Lazy Expiration / Cron hủy đơn & hoàn chỗ

    Bank->>API: POST /api/webhooks/payment (Header: X-Webhook-Signature)
    API->>API: Verify HMAC-SHA256 (timingSafeEqual)
    API->>DB: Check PaymentWebhookLog.eventId (@unique Idempotency)
    API->>DB: BEGIN TX -> SELECT Order ... FOR UPDATE (Row-Level Lock)
    alt Đơn vẫn còn INITIAL
        API->>DB: Update APPROVED + PAID, ghi LoyaltyTransaction (+1%), ghi WebhookLog
        DB-->>API: COMMIT
        API-->>Bank: 200 OK (PAID_APPROVED) + Gửi e-Voucher Email
    else Đơn đã CANCELLED (Thanh toán muộn)
        API->>DB: Thử giữ lại chỗ (reserveOrderItemStock)
        alt Chuyến vẫn còn đủ chỗ
            API->>DB: Update APPROVED + PAID (LATE_PAID_REAPPROVED)
            API-->>Bank: 200 OK + Gửi e-Voucher Email
        else Chuyến đã hết chỗ
            API->>DB: Rollback phần giữ chỗ -> Ghi PAID + REFUND_REQUIRED
            API-->>Bank: 200 OK (LATE_PAID_REFUND_REQUIRED - Cờ hoàn tiền cho Admin)
        end
    end
```

---

## 4. Checklist Kiểm Chứng Kỹ Thuật Trong 10 Phút

| Phút | Hạng mục kiểm chứng | Nơi xem / Lệnh chạy nhanh |
| --- | --- | --- |
| **0–2** | **Kiến trúc & Quyết định thiết kế** | Đọc 12 ADRs tại [`docs/DECISIONS.md`](./DECISIONS.md) và đặc tả tổng thể tại [`docs/SPECIFICATIONS.md`](./SPECIFICATIONS.md). |
| **2–4** | **Core Concurrency & FinTech Safety** | Xem [`src/lib/order-holds.ts`](../src/lib/order-holds.ts) (atomic `updateMany` + lazy expire), [`src/lib/payment-webhook.ts`](../src/lib/payment-webhook.ts) (`SELECT ... FOR UPDATE` + late-payment compensation), [`src/lib/loyalty.ts`](../src/lib/loyalty.ts) (immutable ledger). |
| **4–6** | **Defense-in-Depth Security** | Xem [`src/middleware.ts`](../src/middleware.ts) (Nonce CSP + Origin/`Sec-Fetch-Site` CSRF), [`src/lib/jwt.ts`](../src/lib/jwt.ts) (`ADMIN_JWT_SECRET` + `tokenVersion` + `pwdSig`), [`src/lib/rate-limit.ts`](../src/lib/rate-limit.ts) (Upstash `PEXPIRE NX` + IPv6 `/64`), [`src/lib/audit.ts`](../src/lib/audit.ts) & [`src/lib/logger.ts`](../src/lib/logger.ts) (redaction). |
| **6–8** | **Database Indexing & Benchmark** | Xem ma trận index 19 models tại [`docs/PERFORMANCE.md`](./PERFORMANCE.md) và chạy `npx tsx scripts/benchmark.ts --scale=medium` trên PostgreSQL cục bộ. |
| **8–10** | **Quality Gates & API Contract** | Chạy `npx tsc --noEmit`, `npm test`, `npm run lint`; đối chiếu [`openapi.json`](../openapi.json) (85 routes), [`public/llms.txt`](../public/llms.txt), và kiểm tra `/api/healthz` & `/api/health`. |
