# Chính Sách Bảo Mật (Security Policy)

## Phiên Bản Được Hỗ Trợ

Chỉ nhánh `main` mới nhất và bản triển khai production (`https://travel-vn-kappa.vercel.app`) nhận các bản vá bảo mật định kỳ.

| Nhánh / Phiên bản | Hỗ trợ |
| :--- | :---: |
| `main` (mới nhất) | :white_check_mark: |
| Các bản snapshot cũ | :x: |

## Cơ Chế Phòng Thủ Đa Tầng (Defense-in-Depth)

TravelVN (`VN.TRAVEL`) áp dụng các lớp kiểm soát bảo mật từ biên (Edge) xuống tầng dữ liệu:

- **Tách Biệt Khóa Ký JWT & Thu Hồi Phiên Tức Thì:** Phân tách `ADMIN_JWT_SECRET` và `JWT_SECRET` (`HS256`, `HttpOnly`, `SameSite=Lax`, `Secure`), kết hợp `tokenVersion` (`/logout-all`) và `pwdSig` để vô hiệu hóa ngay mọi phiên khi đổi mật khẩu.
- **Edge CSRF & Per-Request Nonce CSP:** Chặn yêu cầu ghi cross-site bằng kiểm tra `Sec-Fetch-Site` + `Origin`, sinh nonce CSP động cho mỗi request (`script-src 'self' 'nonce-...' 'strict-dynamic'`), kèm `X-Request-Id` xuyên suốt và `X-Robots-Tag: noindex, nofollow` cho `/admin*`.
- **Idempotent Signed Webhooks & Anti-Oversell:** Xác thực chữ ký **HMAC-SHA256** (`crypto.timingSafeEqual`), chống xử lý lặp qua `PaymentWebhookLog.eventId @unique`, trừ chỗ nguyên tử (`updateMany` có điều kiện) và khóa dòng bi quan (`SELECT ... FOR UPDATE`) cho thanh toán muộn.
- **Rate Limiting Phân Tán & Upload Hardening:** Upstash Redis atomic pipeline (`INCR` + `PEXPIRE NX` + `PTTL`) chuẩn hóa IPv6 `/64` (tự fallback bounded in-memory), giới hạn upload 4MB kiểm tra Magic Bytes (chặn SVG/HTML), và structured JSON logger tự động che mật khẩu/token/credentials.

## Báo Cáo Lỗ Hổng Bảo Mật

Nếu bạn phát hiện lỗ hổng bảo mật trên **TravelVN**, vui lòng **không** mở GitHub Issue công khai.

1. Sử dụng tính năng **Private Vulnerability Reporting** (tab *Security* → *Report a vulnerability*) hoặc liên hệ trực tiếp qua trang GitHub [@giakiet22102006](https://github.com/giakiet22102006).
2. Đính kèm các bước tái hiện chi tiết, endpoint/file bị ảnh hưởng và mức độ tác động dự kiến.
3. Maintainer sẽ phản hồi xác nhận trong vòng **48 giờ** và cung cấp kế hoạch khắc phục sau khi tái hiện thành công.
