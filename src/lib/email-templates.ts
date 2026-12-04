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

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
