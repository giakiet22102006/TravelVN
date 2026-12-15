import QRCode from "qrcode";
import { resolvePublicBaseUrl } from "./cron-auth";

/**
 * Builds the e-Voucher verification URL encoded inside the QR code.
 * Intentionally omits phone numbers (PII) so scanning opens the verification
 * gate instead of exposing customer contact details directly in the QR payload.
 */
export function buildVoucherVerificationUrl(orderCode: string): string {
  const normalizedCode = orderCode.trim();
  if (!normalizedCode) {
    throw new Error("Order code is required to build voucher verification URL");
  }
  const baseUrl = resolvePublicBaseUrl();
  return `${baseUrl}/orders/${encodeURIComponent(normalizedCode)}/voucher`;
}

/**
 * Generates an ISO/IEC 18004 compliant QR code as inline SVG markup.
 */
export async function generateQrSvgMarkup(payload: string): Promise<string> {
  const normalizedPayload = payload.trim();
  if (!normalizedPayload) {
    throw new Error("QR payload must not be empty");
  }

  return QRCode.toString(normalizedPayload, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: {
      dark: "#162229",
      light: "#FFFFFF",
    },
  });
}
