import crypto from "crypto";
import { OrderStatus, PaymentStatus, RefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { awardOrderPointsIfEligibleTx } from "@/lib/loyalty";
import {
  LatePaidRollbackError,
  logInvalidSignatureAttempt,
  parseWebhookFields,
  parseWebhookJson,
  sendWebhookConfirmationEmail,
  upsertWebhookLog,
  type WebhookTxResult,
} from "./payment-webhook-helpers";
import {
  recordLatePaidRefundRequired,
  reopenCancelledOrderOnLatePaidTx,
} from "./payment-webhook-reconcile";

export { reconcileRedeemedPointsOnReopenTx } from "./payment-webhook-reconcile";

export function getPaymentWebhookSecret(): string {
  const secret =
    process.env.PAYMENT_WEBHOOK_SECRET || process.env.JWT_SECRET;
  if (secret) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "PAYMENT_WEBHOOK_SECRET or JWT_SECRET must be configured in production"
    );
  }
  return "dev-payment-webhook-secret";
}

export function signWebhookPayload(rawBody: string): string {
  return crypto
    .createHmac("sha256", getPaymentWebhookSecret())
    .update(rawBody)
    .digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  providedSig: string
): boolean {
  const normalized = providedSig.trim().replace(/^sha256=/i, "");
  if (!/^[0-9a-f]+$/i.test(normalized) || normalized.length % 2 !== 0) {
    return false;
  }

  const expectedHex = signWebhookPayload(rawBody);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const providedBuf = Buffer.from(normalized, "hex");

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function isPaymentSandboxEnabled(): boolean {
  return (
    process.env.ENABLE_PAYMENT_SANDBOX === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

export interface WebhookProcessResult {
  status: number;
  body: Record<string, unknown>;
}

export async function processSignedPaymentWebhook(
  rawBody: string,
  signatureHeader: string
): Promise<WebhookProcessResult> {
  const parsed = parseWebhookJson(rawBody);

  if (!verifyWebhookSignature(rawBody, signatureHeader)) {
    await logInvalidSignatureAttempt(parsed);
    return {
      status: 401,
      body: { message: "Chữ ký webhook không hợp lệ" },
    };
  }

  if (!parsed) {
    return {
      status: 400,
      body: { message: "Payload JSON không hợp lệ" },
    };
  }

  const fields = parseWebhookFields(parsed);
  if (!fields) {
    return {
      status: 400,
      body: {
        message: "Thiếu dữ liệu webhook hợp lệ (eventId, orderCode, amount > 0)",
      },
    };
  }

  const { eventId, orderCode, amount, provider, payloadJson } = fields;

  const existing = await prisma.paymentWebhookLog.findUnique({
    where: { eventId },
  });
  if (existing && existing.signatureValid) {
    return {
      status: 200,
      body: { ok: true, duplicate: true, outcome: existing.outcome },
    };
  }

  let txResult: WebhookTxResult;

  try {
    txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "code" = ${orderCode} AND "deleted" = false FOR UPDATE`;

      const order = await tx.order.findFirst({
        where: { code: orderCode, deleted: false },
        include: { items: true },
      });

      if (!order) {
        await upsertWebhookLog(tx, {
          provider,
          eventId,
          orderCode,
          amount,
          signatureValid: true,
          outcome: "ORDER_NOT_FOUND",
          payload: payloadJson,
        });
        return {
          status: 404,
          body: {
            ok: false,
            outcome: "ORDER_NOT_FOUND",
            message: "Không tìm thấy đơn hàng",
          },
          shouldRevalidate: false,
        };
      }

      if (amount < order.total) {
        await upsertWebhookLog(tx, {
          provider,
          eventId,
          orderCode,
          amount,
          signatureValid: true,
          outcome: "INSUFFICIENT_AMOUNT",
          payload: payloadJson,
        });
        return {
          status: 400,
          body: {
            ok: false,
            outcome: "INSUFFICIENT_AMOUNT",
            message: "Số tiền thanh toán chưa đủ tổng đơn hàng",
          },
          shouldRevalidate: false,
        };
      }

      if (order.paymentStatus === PaymentStatus.PAID) {
        await upsertWebhookLog(tx, {
          provider,
          eventId,
          orderCode,
          amount,
          signatureValid: true,
          outcome: "ALREADY_PAID",
          payload: payloadJson,
        });
        return {
          status: 200,
          body: { ok: true, duplicate: true, outcome: "ALREADY_PAID" },
          shouldRevalidate: false,
        };
      }

      if (order.status !== OrderStatus.CANCELLED) {
        const updated = await tx.order.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.APPROVED,
            paymentStatus: PaymentStatus.PAID,
            refundStatus: RefundStatus.NONE,
            paidAt: new Date(),
            paymentRef: eventId,
          },
        });

        await awardOrderPointsIfEligibleTx(tx, updated.id);

        await upsertWebhookLog(tx, {
          provider,
          eventId,
          orderCode,
          amount,
          signatureValid: true,
          outcome: "PAID_APPROVED",
          payload: payloadJson,
        });

        return {
          status: 200,
          body: { ok: true, outcome: "PAID_APPROVED", orderCode },
          shouldRevalidate: true,
          emailTarget: {
            to: updated.email,
            orderCode: updated.code,
            fullName: updated.fullName,
            phone: updated.phone,
            total: updated.total,
            paymentStatus: updated.paymentStatus,
            items: order.items,
          },
        };
      }

      return reopenCancelledOrderOnLatePaidTx(tx, order, fields);
    });
  } catch (err) {
    if (!(err instanceof LatePaidRollbackError)) {
      throw err;
    }

    // Re-reservation rolled back cleanly; record PAID + REFUND_REQUIRED on cancelled order
    txResult = await recordLatePaidRefundRequired(fields);
  }

  if (txResult.shouldRevalidate) {
    revalidateClientToursCache();
  }

  if (txResult.emailTarget) {
    await sendWebhookConfirmationEmail(txResult.emailTarget);
  }

  return { status: txResult.status, body: txResult.body };
}
