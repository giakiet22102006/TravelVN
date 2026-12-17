import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { buildVoucherVerificationUrl } from "@/lib/qr";

const TERMINAL_SUCCESS_OUTCOMES = new Set([
  "PAID_APPROVED",
  "LATE_PAID_REAPPROVED",
  "LATE_PAID_REFUND_REQUIRED",
]);

export class LatePaidRollbackError extends Error {
  constructor() {
    super("LATE_PAID_INSUFFICIENT_STOCK");
  }
}

export interface WebhookEmailTarget {
  to: string | null;
  orderCode: string;
  fullName: string;
  phone: string;
  total: number;
  paymentStatus: string;
  items: Array<{
    name: string;
    departureLocation: string;
    departureDate: Date | null;
    quantityAdult: number;
    quantityChild: number;
    quantityBaby: number;
  }>;
}

export interface WebhookTxResult {
  status: number;
  body: Record<string, unknown>;
  shouldRevalidate: boolean;
  emailTarget?: WebhookEmailTarget;
}

export interface ParsedWebhookFields {
  eventId: string;
  orderCode: string;
  amount: number;
  provider: string;
  payloadJson: Prisma.InputJsonValue;
}

export async function upsertWebhookLog(
  client: Prisma.TransactionClient | typeof prisma,
  data: {
    provider: string;
    eventId: string;
    orderCode: string;
    amount: number;
    signatureValid: boolean;
    outcome: string;
    payload: Prisma.InputJsonValue;
  }
): Promise<void> {
  const existing = await client.paymentWebhookLog.findUnique({
    where: { eventId: data.eventId },
    select: { signatureValid: true, outcome: true },
  });

  if (existing?.signatureValid && TERMINAL_SUCCESS_OUTCOMES.has(existing.outcome)) {
    return;
  }

  await client.paymentWebhookLog.upsert({
    where: { eventId: data.eventId },
    create: data,
    update: {
      provider: data.provider,
      orderCode: data.orderCode,
      amount: data.amount,
      signatureValid: data.signatureValid,
      outcome: data.outcome,
      payload: data.payload,
    },
  });
}

export function parseWebhookJson(rawBody: string): Record<string, unknown> | null {
  try {
    const raw = JSON.parse(rawBody);
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return raw as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function logInvalidSignatureAttempt(
  parsed: Record<string, unknown> | null,
  rawByteLength = 0
): Promise<void> {
  if (!parsed || typeof parsed.eventId !== "string" || !parsed.eventId.trim()) {
    return;
  }
  const eventId = parsed.eventId.trim().slice(0, 128);
  const orderCode =
    typeof parsed.orderCode === "string" ? parsed.orderCode.trim().slice(0, 64) : "";
  const rawAmt = Number(parsed.amount);
  const amount = Number.isFinite(rawAmt) && rawAmt > 0 ? Math.floor(rawAmt) : 0;
  const provider =
    typeof parsed.provider === "string" && parsed.provider.trim()
      ? parsed.provider.trim().slice(0, 64)
      : "SEPAY_VIETQR";

  const boundedPayload: Prisma.InputJsonValue = {
    truncated: true,
    eventId,
    orderCode,
    amount,
    provider,
    bodyBytes: rawByteLength,
  };

  try {
    await prisma.paymentWebhookLog.create({
      data: {
        provider,
        eventId,
        orderCode,
        amount,
        signatureValid: false,
        outcome: "INVALID_SIGNATURE",
        payload: boundedPayload,
      },
    });
  } catch {
    // Ignore duplicate eventId or log failures on invalid signature attempts
  }
}

export function parseWebhookFields(parsed: Record<string, unknown>): ParsedWebhookFields | null {
  const eventId = typeof parsed.eventId === "string" ? parsed.eventId.trim() : "";
  const orderCode = typeof parsed.orderCode === "string" ? parsed.orderCode.trim() : "";
  const rawAmount = Number(parsed.amount);
  const provider =
    typeof parsed.provider === "string" && parsed.provider.trim()
      ? parsed.provider.trim()
      : "SEPAY_VIETQR";

  if (!eventId || !orderCode || !Number.isFinite(rawAmount) || rawAmount <= 0) {
    return null;
  }

  return {
    eventId,
    orderCode,
    amount: Math.floor(rawAmount),
    provider,
    payloadJson: parsed as Prisma.InputJsonValue,
  };
}

export async function sendWebhookConfirmationEmail(emailTarget: WebhookEmailTarget): Promise<void> {
  if (!emailTarget.to) return;
  const voucherUrl = buildVoucherVerificationUrl(emailTarget.orderCode);

  try {
    await sendOrderConfirmationEmail({
      to: emailTarget.to,
      orderCode: emailTarget.orderCode,
      fullName: emailTarget.fullName,
      total: emailTarget.total,
      paymentStatus: emailTarget.paymentStatus,
      voucherUrl,
      items: emailTarget.items,
    });
  } catch {
    // Email failure must never fail webhook processing
  }
}
