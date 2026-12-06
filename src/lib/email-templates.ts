export interface OrderConfirmationEmailItem {
  name: string;
  departureLocation: string;
  departureDate?: Date | string | null;
  quantityAdult: number;
  quantityChild: number;
  quantityBaby: number;
}

export interface OrderConfirmationTemplateInput {
  orderCode: string;
  fullName: string;
  total: number;
  paymentStatus: string;
  voucherUrl: string;
  items: OrderConfirmationEmailItem[];
}

export interface PasswordResetOtpTemplateInput {
  otp: string;
  scope: "admin" | "client";
  expiresMinutes?: number;
}

export type OrderStatusEmailKind = "APPROVED_PAID" | "CANCELLED" | "REFUNDED";

export interface OrderStatusUpdateTemplateInput {
  orderCode: string;
  fullName: string;
  statusKind: OrderStatusEmailKind;
  total: number;
  voucherUrl?: string | null;
  cancelReason?: string | null;
  refundAmount?: number | null;
}

export interface PreDepartureReminderTemplateInput {
  orderCode: string;
  fullName: string;
  tourName: string;
  departureDate: Date | string;
  departureLocation: string;
  departureCode?: string | null;
  airline?: string | null;
  flightOut?: string | null;
  flightBack?: string | null;
  voucherUrl: string;
}

export interface PostTripReviewInviteTemplateInput {
  orderCode: string;
  fullName: string;
  tourName: string;
  reviewUrl: string;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeEmailUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (/^(https?:\/\/|\/)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return "#";
}

function formatDateDisplayVN(input: Date | string): string {
  if (typeof input === "string") {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
      return escapeHtml(input);
    }
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(parsed);
  }
  if (Number.isNaN(input.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(input);
}

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + "đ";
}

function renderOrderItemRow(item: OrderConfirmationEmailItem): string {
  const safeName = escapeHtml(item.name);
  const safeLoc = escapeHtml(item.departureLocation || "Hà Nội");
  return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E0D8;color:#162229;font-weight:600;">
            ${safeName}<br/>
            <span style="font-size:12px;color:#53626B;font-weight:400;">Khởi hành tại: ${safeLoc}</span>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #E2E0D8;color:#162229;text-align:right;font-size:13px;white-space:nowrap;">
            NL: ${item.quantityAdult} | TE: ${item.quantityChild} | EB: ${item.quantityBaby}
          </td>
        </tr>
      `;
}

export function renderOrderConfirmationEmailHtml(
  input: OrderConfirmationTemplateInput
): string {
  const isPaid = input.paymentStatus === "PAID";
  const statusText = isPaid ? "Đã thanh toán & Xác nhận" : "Đang chờ thanh toán";
  const itemsHtml = input.items.map(renderOrderItemRow).join("");

  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F8F7F3;padding:24px;border-radius:12px;">
      <div style="background:#FFFFFF;border:1px solid #E2E0D8;border-radius:12px;padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#1E6078;">VN.TRAVEL — Xác nhận đơn hàng #${escapeHtml(input.orderCode)}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#53626B;">
          Xin chào <strong style="color:#162229;">${escapeHtml(input.fullName)}</strong>, cảm ơn bạn đã đặt tour tại VN.TRAVEL.
        </p>

        <div style="background:#EAF2F5;border:1px solid #C4D9E2;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:14px;color:#162229;">
          <div><strong>Mã đơn hàng:</strong> ${escapeHtml(input.orderCode)}</div>
          <div style="margin-top:4px;"><strong>Trạng thái thanh toán:</strong> ${statusText}</div>
          <div style="margin-top:4px;"><strong>Tổng thanh toán:</strong> <span style="color:#BA4B2D;font-weight:700;">${formatVND(input.total)}</span></div>
        </div>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
          <thead>
            <tr>
              <th style="text-align:left;padding:8px 12px;border-bottom:2px solid #E2E0D8;color:#53626B;font-size:12px;">Hành trình</th>
              <th style="text-align:right;padding:8px 12px;border-bottom:2px solid #E2E0D8;color:#53626B;font-size:12px;">Hành khách</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="text-align:center;">
          <a href="${escapeHtml(input.voucherUrl)}" style="display:inline-block;background:#1E6078;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:8px;">
            Xem &amp; In e-Voucher (QR)
          </a>
        </div>
      </div>
    </div>
  `;
}

export function renderPasswordResetOtpEmailHtml(
  input: PasswordResetOtpTemplateInput
): string {
  const expiresMinutes = input.expiresMinutes ?? 5;
  const portalLabel =
    input.scope === "admin"
      ? "Cổng Quản Trị VN.TRAVEL"
      : "Tài Khoản Khách Hàng VN.TRAVEL";
  const safeOtp = escapeHtml(input.otp);

  return `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;background:#F8F7F3;padding:24px;border-radius:12px;">
      <div style="background:#FFFFFF;border:1px solid #E2E0D8;border-radius:12px;padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#1E6078;">Mã OTP Khôi Phục Mật Khẩu</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#53626B;">
          Bạn vừa yêu cầu đặt lại mật khẩu cho <strong>${portalLabel}</strong>. Vui lòng nhập mã xác thực bên dưới:
        </p>
        <div style="background:#EAF2F5;border:1px solid #C4D9E2;border-radius:10px;padding:16px;text-align:center;margin-bottom:16px;">
          <span style="font-size:28px;font-weight:700;letter-spacing:6px;color:#162229;">${safeOtp}</span>
        </div>
        <p style="margin:0 0 8px;font-size:13px;color:#53626B;">
          Mã OTP có hiệu lực trong <strong>${expiresMinutes} phút</strong> và sẽ bị khóa nếu nhập sai quá 5 lần.
        </p>
        <p style="margin:0;font-size:12px;color:#7A8790;">
          Nếu bạn không yêu cầu khôi phục mật khẩu, vui lòng bỏ qua email này và không chia sẻ mã cho bất kỳ ai.
        </p>
      </div>
    </div>
  `;
}

const STATUS_UPDATE_META: Record<
  OrderStatusEmailKind,
  { heading: string; badge: string; accent: string; intro: string }
> = {
  APPROVED_PAID: {
    heading: "Thanh toán thành công & Đã xác nhận chỗ",
    badge: "ĐÃ THANH TOÁN",
    accent: "#1E6078",
    intro:
      "Đơn đặt tour của bạn đã được thanh toán và xác nhận giữ chỗ thành công.",
  },
  CANCELLED: {
    heading: "Thông báo hủy đơn đặt tour",
    badge: "ĐÃ HỦY ĐƠN",
    accent: "#BA4B2D",
    intro: "Đơn đặt tour của bạn đã được chuyển sang trạng thái Đã hủy.",
  },
  REFUNDED: {
    heading: "Xác nhận đã hoàn tiền thành công",
    badge: "ĐÃ HOÀN TIỀN",
    accent: "#1B6B46",
    intro:
      "Khoản hoàn tiền cho đơn đặt tour của bạn đã được VN.TRAVEL xử lý hoàn tất.",
  },
};

export function renderOrderStatusUpdateEmailHtml(
  input: OrderStatusUpdateTemplateInput
): string {
  const meta = STATUS_UPDATE_META[input.statusKind];
  const safeCode = escapeHtml(input.orderCode);
  const safeName = escapeHtml(input.fullName);
  const cancelBlock = input.cancelReason
    ? `<div style="margin-top:6px;"><strong>Lý do:</strong> ${escapeHtml(input.cancelReason)}</div>`
    : "";
  const refundBlock =
    input.statusKind === "REFUNDED"
      ? `<div style="margin-top:6px;"><strong>Số tiền đã hoàn:</strong> <span style="color:#1B6B46;font-weight:700;">${formatVND(input.refundAmount ?? input.total)}</span></div>`
      : "";
  const voucherCta = input.voucherUrl
    ? `<div style="text-align:center;margin-top:20px;"><a href="${sanitizeEmailUrl(input.voucherUrl)}" style="display:inline-block;background:#1E6078;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:8px;">Xem &amp; In e-Voucher (QR)</a></div>`
    : "";

  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F8F7F3;padding:24px;border-radius:12px;">
      <div style="background:#FFFFFF;border:1px solid #E2E0D8;border-radius:12px;padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:${meta.accent};">VN.TRAVEL — ${meta.heading} #${safeCode}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#53626B;">
          Xin chào <strong style="color:#162229;">${safeName}</strong>, ${meta.intro}
        </p>
        <div style="background:#EAF2F5;border:1px solid #C4D9E2;border-radius:8px;padding:12px 16px;font-size:14px;color:#162229;">
          <div><strong>Mã đơn hàng:</strong> ${safeCode}</div>
          <div style="margin-top:6px;"><strong>Trạng thái:</strong> ${meta.badge}</div>
          <div style="margin-top:6px;"><strong>Tổng giá trị đơn:</strong> <span style="color:#BA4B2D;font-weight:700;">${formatVND(input.total)}</span></div>
          ${refundBlock}
          ${cancelBlock}
        </div>
        ${voucherCta}
      </div>
    </div>
  `;
}

export function renderPreDepartureReminderEmailHtml(
  input: PreDepartureReminderTemplateInput
): string {
  const safeCode = escapeHtml(input.orderCode);
  const safeName = escapeHtml(input.fullName);
  const safeTour = escapeHtml(input.tourName);
  const safeDate = formatDateDisplayVN(input.departureDate);
  const safeLoc = escapeHtml(input.departureLocation || "Hà Nội");
  const safeDepCode = input.departureCode
    ? `<div style="margin-top:6px;"><strong>Mã đoàn:</strong> ${escapeHtml(input.departureCode)}</div>`
    : "";
  const flights = [input.flightOut, input.flightBack]
    .filter((f): f is string => Boolean(f?.trim()))
    .map((f) => escapeHtml(f.trim()))
    .join(" / ");
  const flightLabel = [input.airline?.trim() ? escapeHtml(input.airline.trim()) : "", flights]
    .filter(Boolean)
    .join(" — ");
  const flightBlock = flightLabel
    ? `<div style="margin-top:6px;"><strong>Thông tin chuyến bay:</strong> ${flightLabel}</div>`
    : "";

  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F8F7F3;padding:24px;border-radius:12px;">
      <div style="background:#FFFFFF;border:1px solid #E2E0D8;border-radius:12px;padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#1E6078;">Nhắc lịch khởi hành sắp tới — #${safeCode}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#53626B;">
          Xin chào <strong style="color:#162229;">${safeName}</strong>, hành trình của bạn cùng VN.TRAVEL sắp bắt đầu! Vui lòng chuẩn bị giấy tờ tùy thân hợp lệ và có mặt trước giờ hẹn.
        </p>
        <div style="background:#EAF2F5;border:1px solid #C4D9E2;border-radius:8px;padding:14px 16px;margin-bottom:20px;font-size:14px;color:#162229;">
          <div><strong>Tour:</strong> ${safeTour}</div>
          <div style="margin-top:6px;"><strong>Ngày khởi hành:</strong> ${safeDate}</div>
          <div style="margin-top:6px;"><strong>Điểm khởi hành:</strong> ${safeLoc}</div>
          ${safeDepCode}
          ${flightBlock}
        </div>
        <div style="text-align:center;">
          <a href="${sanitizeEmailUrl(input.voucherUrl)}" style="display:inline-block;background:#1E6078;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:8px;">
            Mở e-Voucher &amp; Mã QR Check-in
          </a>
        </div>
      </div>
    </div>
  `;
}

export function renderPostTripReviewInviteEmailHtml(
  input: PostTripReviewInviteTemplateInput
): string {
  const safeCode = escapeHtml(input.orderCode);
  const safeName = escapeHtml(input.fullName);
  const safeTour = escapeHtml(input.tourName);

  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#F8F7F3;padding:24px;border-radius:12px;">
      <div style="background:#FFFFFF;border:1px solid #E2E0D8;border-radius:12px;padding:24px;">
        <h1 style="margin:0 0 8px;font-size:20px;color:#1E6078;">Cảm ơn bạn đã đồng hành cùng VN.TRAVEL!</h1>
        <p style="margin:0 0 14px;font-size:14px;color:#53626B;">
          Xin chào <strong style="color:#162229;">${safeName}</strong>, hy vọng bạn đã có những trải nghiệm đáng nhớ trong chuyến đi <strong style="color:#162229;">${safeTour}</strong> (Đơn #${safeCode}).
        </p>
        <p style="margin:0 0 20px;font-size:14px;color:#53626B;">
          Đánh giá chân thực của bạn sẽ giúp VN.TRAVEL nâng cao chất lượng dịch vụ và hỗ trợ các du khách khác chọn được hành trình phù hợp.
        </p>
        <div style="text-align:center;">
          <a href="${sanitizeEmailUrl(input.reviewUrl)}" style="display:inline-block;background:#BA4B2D;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:8px;">
            Viết đánh giá chuyến đi
          </a>
        </div>
      </div>
    </div>
  `;
}
