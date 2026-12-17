import {
  OrderStatus,
  PaymentStatus,
  RecordStatus,
  RefundStatus,
  type Prisma,
} from "@prisma/client";
import type { MemberTierInfo } from "@/types/ota";

export const WELCOME_BONUS_POINTS = 100;
export const POINT_VALUE_VND = 1_000;
const SILVER_TIER_MIN_POINTS = 500;
const GOLD_TIER_MIN_POINTS = 1_500;
const MAX_PG_INT32 = 2_147_483_647;

export class InsufficientPointsError extends Error {
  readonly code = "INSUFFICIENT_POINTS" as const;
  readonly status = 409 as const;

  constructor(message = "Số dư điểm thưởng không đủ để quy đổi cho đơn hàng.") {
    super(message);
    this.name = "InsufficientPointsError";
  }
}

export function computeMemberTier(lifetimePoints: number): MemberTierInfo {
  const pts = Number.isFinite(lifetimePoints) ? Math.max(0, Math.floor(lifetimePoints)) : 0;

  if (pts >= GOLD_TIER_MIN_POINTS) {
    return {
      tier: "GOLD",
      label: "Thành viên Vàng",
      nextTier: null,
      nextTierMinPoints: null,
      progressPercent: 100,
      pointsToNext: 0,
    };
  }

  if (pts >= SILVER_TIER_MIN_POINTS) {
    const span = GOLD_TIER_MIN_POINTS - SILVER_TIER_MIN_POINTS;
    const progressPercent = Math.min(
      99,
      Math.max(0, Math.floor(((pts - SILVER_TIER_MIN_POINTS) / span) * 100))
    );
    return {
      tier: "SILVER",
      label: "Thành viên Bạc",
      nextTier: "GOLD",
      nextTierMinPoints: GOLD_TIER_MIN_POINTS,
      progressPercent,
      pointsToNext: GOLD_TIER_MIN_POINTS - pts,
    };
  }

  const progressPercent = Math.min(
    99,
    Math.max(0, Math.floor((pts / SILVER_TIER_MIN_POINTS) * 100))
  );
  return {
    tier: "BRONZE",
    label: "Thành viên Đồng",
    nextTier: "SILVER",
    nextTierMinPoints: SILVER_TIER_MIN_POINTS,
    progressPercent,
    pointsToNext: SILVER_TIER_MIN_POINTS - pts,
  };
}

/**
 * 1 point = 1.000đ, capped at 20% of post-coupon order subtotal using exact integer math.
 */
export function calculateMaxRedeemablePoints(
  postCouponSubTotal: number,
  availablePoints: number
): number {
  if (!Number.isFinite(postCouponSubTotal) || !Number.isFinite(availablePoints)) {
    return 0;
  }
  const safeAvailable = Math.max(0, Math.floor(availablePoints));
  const maxBySubTotal = Math.floor(Math.max(0, postCouponSubTotal) / 5_000);
  return Math.min(safeAvailable, maxBySubTotal);
}

/**
 * Earn 1% of final order total (1 point per 100.000đ).
 */
export function calculateEarnedPoints(orderTotal: number): number {
  if (!Number.isFinite(orderTotal) || orderTotal <= 0) {
    return 0;
  }
  return Math.floor(orderTotal / 100_000);
}

/**
 * Grants +100 Welcome Bonus points once per user.
 * Locks the User row FOR UPDATE because PostgreSQL @@unique([userId, orderId, type])
 * treats NULL orderId values as distinct.
 */
export async function grantWelcomeBonusTx(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<{ granted: boolean; points: number }> {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE
  `;

  const existing = await tx.loyaltyTransaction.findFirst({
    where: { userId, type: "WELCOME_BONUS" },
    select: { id: true },
  });

  if (existing) {
    return { granted: false, points: 0 };
  }

  await tx.loyaltyTransaction.create({
    data: {
      userId,
      orderId: null,
      type: "WELCOME_BONUS",
      points: WELCOME_BONUS_POINTS,
      description: "Quà chào mừng thành viên mới (+100 điểm = 100.000đ)",
    },
  });

  await tx.user.update({
    where: { id: userId },
    data: {
      loyaltyPoints: { increment: WELCOME_BONUS_POINTS },
      lifetimePoints: { increment: WELCOME_BONUS_POINTS },
    },
  });

  return { granted: true, points: WELCOME_BONUS_POINTS };
}

/**
 * Atomically deducts loyalty points inside an order-creation transaction.
 * Throws InsufficientPointsError (409) when concurrent requests race for the same balance.
 */
export async function redeemPointsForOrderTx(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    orderId: string;
    orderCode: string;
    pointsToRedeem: number;
  }
): Promise<{ pointsRedeemed: number; pointsDiscount: number }> {
  const pts = Number.isFinite(params.pointsToRedeem) ? Math.floor(params.pointsToRedeem) : 0;

  if (pts <= 0) {
    return { pointsRedeemed: 0, pointsDiscount: 0 };
  }

  if (pts > MAX_PG_INT32) {
    throw new InsufficientPointsError();
  }

  const updated = await tx.user.updateMany({
    where: {
      id: params.userId,
      deleted: false,
      status: RecordStatus.ACTIVE,
      loyaltyPoints: { gte: pts },
    },
    data: {
      loyaltyPoints: { decrement: pts },
    },
  });

  if (updated.count === 0) {
    throw new InsufficientPointsError();
  }

  const pointsDiscount = pts * POINT_VALUE_VND;

  await tx.loyaltyTransaction.create({
    data: {
      userId: params.userId,
      orderId: params.orderId,
      type: "ORDER_REDEEM",
      points: -pts,
      description: `Quy đổi ${pts.toLocaleString("vi-VN")} điểm giảm giá cho đơn ${params.orderCode}`,
    },
  });

  return { pointsRedeemed: pts, pointsDiscount };
}

/**
 * Idempotently credits 1% earned points when an order has userId != null,
 * status === APPROVED, paymentStatus === PAID, and refundStatus !== REFUNDED.
 * Uses Order FOR UPDATE + append-only net ledger check with monotonic seq.
 */
export async function awardOrderPointsIfEligibleTx(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<{ awarded: boolean; points: number }> {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE
  `;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      userId: true,
      status: true,
      paymentStatus: true,
      refundStatus: true,
      total: true,
      deleted: true,
    },
  });

  if (
    !order ||
    order.deleted ||
    !order.userId ||
    order.status !== OrderStatus.APPROVED ||
    order.paymentStatus !== PaymentStatus.PAID ||
    order.refundStatus === RefundStatus.REFUNDED
  ) {
    return { awarded: false, points: 0 };
  }

  const pts = calculateEarnedPoints(order.total);
  if (pts <= 0) {
    return { awarded: false, points: 0 };
  }

  const earnRows = await tx.loyaltyTransaction.findMany({
    where: {
      userId: order.userId,
      orderId: order.id,
      type: { in: ["ORDER_EARN", "ORDER_REFUND_REVOKE"] },
    },
    select: { type: true, points: true },
  });

  const netEarned = earnRows.reduce((sum, r) => sum + r.points, 0);
  if (netEarned > 0) {
    return { awarded: false, points: 0 };
  }

  const earnCount = earnRows.filter((r) => r.type === "ORDER_EARN").length;

  await tx.loyaltyTransaction.create({
    data: {
      userId: order.userId,
      orderId: order.id,
      type: "ORDER_EARN",
      seq: earnCount + 1,
      points: pts,
      description: `Tích điểm 1% từ đơn hàng ${order.code}`,
    },
  });

  await tx.user.update({
    where: { id: order.userId },
    data: {
      loyaltyPoints: { increment: pts },
      lifetimePoints: { increment: pts },
    },
  });

  await tx.order.update({
    where: { id: order.id },
    data: { pointsEarned: pts },
  });

  return { awarded: true, points: pts };
}

/**
 * Idempotently refunds redeemed points back to User.loyaltyPoints when an order is cancelled.
 * Uses Order FOR UPDATE + append-only net ledger balance across redeem/refund/reclaim entries.
 */
export async function refundRedeemedPointsIfAnyTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  reasonLabel?: string
): Promise<{ refunded: boolean; points: number }> {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE
  `;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      userId: true,
      pointsRedeemed: true,
    },
  });

  if (!order || !order.userId || order.pointsRedeemed <= 0) {
    return { refunded: false, points: 0 };
  }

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
  if (netRedeemed >= 0) {
    return { refunded: false, points: 0 };
  }

  const refundPoints = Math.abs(netRedeemed);
  const refundCount = redeemRows.filter((r) => r.type === "ORDER_REDEEM_REFUND").length;

  const description = reasonLabel
    ? `Hoàn ${refundPoints.toLocaleString("vi-VN")} điểm từ đơn ${order.code} (${reasonLabel})`
    : `Hoàn ${refundPoints.toLocaleString("vi-VN")} điểm do hủy đơn ${order.code}`;

  await tx.loyaltyTransaction.create({
    data: {
      userId: order.userId,
      orderId: order.id,
      type: "ORDER_REDEEM_REFUND",
      seq: refundCount + 1,
      points: refundPoints,
      description,
    },
  });

  await tx.user.update({
    where: { id: order.userId },
    data: {
      loyaltyPoints: { increment: refundPoints },
    },
  });

  return { refunded: true, points: refundPoints };
}

/**
 * Idempotently revokes earned points when a PAID order is marked REFUNDED or cancelled.
 * Uses Order FOR UPDATE + append-only net ledger balance and clamps User points at 0.
 */
export async function revokeEarnedPointsOnRefundTx(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<{ revoked: boolean; points: number }> {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE
  `;

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      userId: true,
      pointsEarned: true,
    },
  });

  if (!order || !order.userId) {
    return { revoked: false, points: 0 };
  }

  const earnRows = await tx.loyaltyTransaction.findMany({
    where: {
      userId: order.userId,
      orderId: order.id,
      type: { in: ["ORDER_EARN", "ORDER_REFUND_REVOKE"] },
    },
    select: { type: true, points: true },
  });

  const netEarned = earnRows.reduce((sum, r) => sum + r.points, 0);
  if (netEarned <= 0) {
    return { revoked: false, points: 0 };
  }

  const revokeCount = earnRows.filter((r) => r.type === "ORDER_REFUND_REVOKE").length;

  await tx.loyaltyTransaction.create({
    data: {
      userId: order.userId,
      orderId: order.id,
      type: "ORDER_REFUND_REVOKE",
      seq: revokeCount + 1,
      points: -netEarned,
      description: `Thu hồi ${netEarned.toLocaleString("vi-VN")} điểm do hoàn tiền đơn ${order.code}`,
    },
  });

  await tx.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE "id" = ${order.userId} FOR UPDATE
  `;

  const user = await tx.user.findUnique({
    where: { id: order.userId },
    select: { loyaltyPoints: true, lifetimePoints: true },
  });

  if (user) {
    await tx.user.update({
      where: { id: order.userId },
      data: {
        loyaltyPoints: Math.max(0, user.loyaltyPoints - netEarned),
        lifetimePoints: Math.max(0, user.lifetimePoints - netEarned),
      },
    });
  }

  await tx.order.update({
    where: { id: order.id },
    data: { pointsEarned: 0 },
  });

  return { revoked: true, points: netEarned };
}
