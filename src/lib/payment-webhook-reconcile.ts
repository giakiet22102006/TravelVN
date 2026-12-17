import {
  OrderStatus,
  PaymentStatus,
  type Prisma,
  RecordStatus,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { reserveOrderItemStock } from "@/lib/order-holds";
import { reclaimCouponUsageOnReopenTx } from "@/lib/coupons-service";
import { awardOrderPointsIfEligibleTx } from "@/lib/loyalty";
import {
  LatePaidRollbackError,
  upsertWebhookLog,
  type ParsedWebhookFields,
  type WebhookTxResult,
} from "./payment-webhook-helpers";

export async function reconcileRedeemedPointsOnReopenTx(
  tx: Prisma.TransactionClient,
  order: { id: string; userId: string | null; pointsRedeemed: number }
): Promise<{ reconciled: boolean; insufficient: boolean }> {
  if (!order.userId || order.pointsRedeemed <= 0) {
    return { reconciled: true, insufficient: false };
  }

  await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`;

  const redeemRows = await tx.loyaltyTransaction.findMany({
    where: {
      userId: order.userId,
      orderId: order.id,
      type: {
        in: ["ORDER_REDEEM", "ORDER_REDEEM_REFUND", "ORDER_REDEEM_RECLAIM"],
      },
    },
    select: { type: true, points: true },
  });

  const netRedeemed = redeemRows.reduce((sum, r) => sum + r.points, 0);
  if (redeemRows.length === 0 || netRedeemed < 0) {
    return { reconciled: true, insufficient: false };
  }

  const deducted = await tx.user.updateMany({
    where: {
      id: order.userId,
      deleted: false,
      status: RecordStatus.ACTIVE,
      loyaltyPoints: { gte: order.pointsRedeemed },
    },
    data: {
      loyaltyPoints: { decrement: order.pointsRedeemed },
    },
  });

  if (deducted.count === 0) {
    return { reconciled: false, insufficient: true };
  }

  const reclaimCount = redeemRows.filter((r) => r.type === "ORDER_REDEEM_RECLAIM").length;

  await tx.loyaltyTransaction.create({
    data: {
      userId: order.userId,
      orderId: order.id,
      type: "ORDER_REDEEM_RECLAIM",
      seq: reclaimCount + 1,
      points: -order.pointsRedeemed,
      description: `Thu lại ${order.pointsRedeemed.toLocaleString("vi-VN")} điểm quy đổi khi kích hoạt lại đơn hàng`,
    },
  });

  return { reconciled: true, insufficient: false };
}

export async function recordLatePaidRefundRequired(
  params: ParsedWebhookFields
): Promise<WebhookTxResult> {
  const { provider, eventId, orderCode, amount, payloadJson } = params;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "code" = ${orderCode} AND "deleted" = false FOR UPDATE`;

    const existingLog = await tx.paymentWebhookLog.findUnique({
      where: { eventId },
    });
    if (existingLog?.signatureValid) {
      return {
        status: 200,
        body: { ok: true, duplicate: true, outcome: existingLog.outcome },
        shouldRevalidate: false,
      };
    }

    const order = await tx.order.findFirst({
      where: { code: orderCode, deleted: false },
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

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.PAID,
        refundStatus: RefundStatus.REFUND_REQUIRED,
        paidAt: new Date(),
        paymentRef: eventId,
      },
    });

    await upsertWebhookLog(tx, {
      provider,
      eventId,
      orderCode,
      amount,
      signatureValid: true,
      outcome: "LATE_PAID_REFUND_REQUIRED",
      payload: payloadJson,
    });

    return {
      status: 200,
      body: { ok: true, outcome: "LATE_PAID_REFUND_REQUIRED", orderCode },
      shouldRevalidate: true,
    };
  });
}

export async function reopenCancelledOrderOnLatePaidTx(
  tx: Prisma.TransactionClient,
  order: {
    id: string;
    userId: string | null;
    couponCode: string | null;
    pointsRedeemed: number;
    items: Array<{
      tourId: string | null;
      departureId: string | null;
      name: string;
      departureLocation: string;
      departureDate: Date | null;
      quantityAdult: number;
      quantityChild: number;
      quantityBaby: number;
    }>;
  },
  fields: ParsedWebhookFields
): Promise<WebhookTxResult> {
  const { provider, eventId, orderCode, amount, payloadJson } = fields;

  // Late webhook race condition: order was already CANCELLED (e.g. hold expired).
  // Re-reserve stock atomically across ALL items; throw sentinel on any failure
  // so PostgreSQL rolls back all earlier decrements with zero partial leaks.
  for (const item of order.items) {
    if (!item.tourId) {
      throw new LatePaidRollbackError();
    }
    const ok = await reserveOrderItemStock(tx, {
      tourId: item.tourId,
      departureId: item.departureId,
      quantityAdult: item.quantityAdult,
      quantityChild: item.quantityChild,
      quantityBaby: item.quantityBaby,
    });
    if (!ok) {
      throw new LatePaidRollbackError();
    }
  }

  const couponReclaimed = await reclaimCouponUsageOnReopenTx(tx, order.couponCode, {
    enforceLimit: true,
  });
  if (!couponReclaimed) {
    throw new LatePaidRollbackError();
  }

  const reconcile = await reconcileRedeemedPointsOnReopenTx(tx, {
    id: order.id,
    userId: order.userId,
    pointsRedeemed: order.pointsRedeemed,
  });
  if (reconcile.insufficient) {
    throw new LatePaidRollbackError();
  }

  const reapproved = await tx.order.update({
    where: { id: order.id },
    data: {
      status: OrderStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      refundStatus: RefundStatus.NONE,
      paidAt: new Date(),
      paymentRef: eventId,
      cancelReason: null,
    },
  });

  await awardOrderPointsIfEligibleTx(tx, reapproved.id);

  await upsertWebhookLog(tx, {
    provider,
    eventId,
    orderCode,
    amount,
    signatureValid: true,
    outcome: "LATE_PAID_REAPPROVED",
    payload: payloadJson,
  });

  return {
    status: 200,
    body: { ok: true, outcome: "LATE_PAID_REAPPROVED", orderCode },
    shouldRevalidate: true,
    emailTarget: {
      to: reapproved.email,
      orderCode: reapproved.code,
      fullName: reapproved.fullName,
      phone: reapproved.phone,
      total: reapproved.total,
      paymentStatus: reapproved.paymentStatus,
      items: order.items,
    },
  };
}
