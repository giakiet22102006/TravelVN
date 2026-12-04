import {
  renderOrderConfirmationEmailHtml,
  renderPasswordResetOtpEmailHtml,
  type OrderConfirmationEmailItem,
} from "@/lib/email-templates";
import { logger } from "@/lib/logger";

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

const DEFAULT_FROM_EMAIL = "VN.TRAVEL <onboarding@resend.dev>";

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

  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;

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
