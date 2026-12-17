import {
  renderOrderConfirmationEmailHtml,
  renderOrderStatusUpdateEmailHtml,
  renderPasswordResetOtpEmailHtml,
  renderPostTripReviewInviteEmailHtml,
  renderPreDepartureReminderEmailHtml,
  type OrderConfirmationEmailItem,
  type OrderStatusEmailKind,
  type OrderStatusUpdateTemplateInput,
  type PostTripReviewInviteTemplateInput,
  type PreDepartureReminderTemplateInput,
} from "@/lib/email-templates";
import { logger } from "@/lib/logger";

export type { OrderStatusEmailKind };

export interface SendOrderConfirmationEmailInput {
  to?: string | null;
  orderCode: string;
  fullName: string;
  total: number;
  paymentStatus: string;
  voucherUrl: string;
  items: OrderConfirmationEmailItem[];
}

export interface SendEmailResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export interface SendPasswordResetOtpEmailInput {
  to: string;
  otp: string;
  scope: "admin" | "client";
  expiresMinutes?: number;
}

export interface SendOrderStatusUpdateEmailInput extends OrderStatusUpdateTemplateInput {
  to?: string | null;
}

export interface SendPreDepartureReminderEmailInput extends PreDepartureReminderTemplateInput {
  to?: string | null;
}

export interface SendPostTripReviewInviteEmailInput extends PostTripReviewInviteTemplateInput {
  to?: string | null;
}

const DEFAULT_FROM_EMAIL = "VN.TRAVEL <onboarding@resend.dev>";

export function isEmailDeliveryConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  kind: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = params.to.trim();

  if (!apiKey || !to) {
    return { sent: false, skipped: true };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || process.env.EMAIL_FROM?.trim() || DEFAULT_FROM_EMAIL;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject: params.subject,
        html: params.html,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const error = `Resend API ${res.status}: ${errText.slice(0, 200)}`;
      logger.error("Resend email delivery failed", undefined, {
        kind: params.kind,
        status: res.status,
        error,
      });
      return { sent: false, error };
    }

    return { sent: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Email send failed";
    logger.error("Resend email request threw", err, {
      kind: params.kind,
    });
    return { sent: false, error };
  }
}

export async function sendOrderConfirmationEmail(
  input: SendOrderConfirmationEmailInput
): Promise<SendEmailResult> {
  const to = input.to?.trim();
  if (!to) {
    return { sent: false, skipped: true };
  }

  const html = renderOrderConfirmationEmailHtml({
    orderCode: input.orderCode,
    fullName: input.fullName,
    total: input.total,
    paymentStatus: input.paymentStatus,
    voucherUrl: input.voucherUrl,
    items: input.items,
  });

  return sendResendEmail({
    to,
    subject: `[VN.TRAVEL] Xác nhận đơn hàng #${input.orderCode}`,
    html,
    kind: "order_confirmation",
  });
}

export async function sendPasswordResetOtpEmail(
  input: SendPasswordResetOtpEmailInput
): Promise<SendEmailResult> {
  const html = renderPasswordResetOtpEmailHtml({
    otp: input.otp,
    scope: input.scope,
    expiresMinutes: input.expiresMinutes,
  });

  return sendResendEmail({
    to: input.to,
    subject: `[VN.TRAVEL] Mã OTP khôi phục mật khẩu (${input.otp})`,
    html,
    kind: `password_reset_otp_${input.scope}`,
  });
}

const ORDER_STATUS_SUBJECTS: Record<OrderStatusEmailKind, string> = {
  APPROVED_PAID: "Xác nhận thanh toán đơn hàng",
  CANCELLED: "Thông báo hủy đơn hàng",
  REFUNDED: "Xác nhận đã hoàn tiền đơn hàng",
};

export async function sendOrderStatusUpdateEmail(
  input: SendOrderStatusUpdateEmailInput
): Promise<SendEmailResult> {
  const to = input.to?.trim();
  if (!to) {
    return { sent: false, skipped: true };
  }

  const html = renderOrderStatusUpdateEmailHtml(input);
  return sendResendEmail({
    to,
    subject: `[VN.TRAVEL] ${ORDER_STATUS_SUBJECTS[input.statusKind]} #${input.orderCode}`,
    html,
    kind: `order_status_${input.statusKind.toLowerCase()}`,
  });
}

export async function sendPreDepartureReminderEmail(
  input: SendPreDepartureReminderEmailInput
): Promise<SendEmailResult> {
  const to = input.to?.trim();
  if (!to) {
    return { sent: false, skipped: true };
  }

  const html = renderPreDepartureReminderEmailHtml(input);
  return sendResendEmail({
    to,
    subject: `[VN.TRAVEL] Nhắc lịch khởi hành tour sắp tới — #${input.orderCode}`,
    html,
    kind: "pre_departure_reminder",
  });
}

export async function sendPostTripReviewInviteEmail(
  input: SendPostTripReviewInviteEmailInput
): Promise<SendEmailResult> {
  const to = input.to?.trim();
  if (!to) {
    return { sent: false, skipped: true };
  }

  const html = renderPostTripReviewInviteEmailHtml(input);
  return sendResendEmail({
    to,
    subject: `[VN.TRAVEL] Chia sẻ cảm nhận chuyến đi ${input.tourName}`,
    html,
    kind: "post_trip_review_invite",
  });
}
