import crypto from "crypto";
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  RecordStatus,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  calculateCouponDiscount,
  evaluateCouponEligibility,
} from "@/lib/knowledge/coupons";
import {
  calculateMaxRedeemablePoints,
  computeMemberTier,
  InsufficientPointsError,
  POINT_VALUE_VND,
  redeemPointsForOrderTx,
} from "@/lib/loyalty";
import { ORDER_HOLD_TTL_MS } from "@/lib/order-holds";
import type { OrderPassengerInput } from "@/types/ota";
import {
  OrderValidationError,
  type ValidatedOrderInput,
} from "@/lib/orders/order-errors";
import { reserveAndSnapshotOrderItems } from "@/lib/orders/order-reservation";

interface FreshMember {
  id: string;
  loyaltyPoints: number;
  lifetimePoints: number;
}

export type CreatedOrderWithItems = Prisma.OrderGetPayload<{
  include: { items: true };
}>;

export interface CreateOrderResult {
  order: CreatedOrderWithItems | null;
  passengersSnapshot: OrderPassengerInput[];
}

function randomUpperAlnum(length: number): string {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

async function fetchActiveMember(
  tx: Prisma.TransactionClient,
  currentUserId: string | null,
  requestedRedeemPoints: number
): Promise<FreshMember | null> {
  const freshUser = currentUserId
    ? await tx.user.findFirst({
        where: {
          id: currentUserId,
          deleted: false,
          status: RecordStatus.ACTIVE,
        },
        select: {
          id: true,
          loyaltyPoints: true,
          lifetimePoints: true,
        },
      })
    : null;

  if (requestedRedeemPoints > 0 && !freshUser) {
    throw new OrderValidationError(
      "Tài khoản thành viên không khả dụng để đổi điểm",
      403
    );
  }

  return freshUser;
}

async function resolveCouponDiscount(
  tx: Prisma.TransactionClient,
  couponRaw: string,
  subTotal: number,
  freshUser: FreshMember | null
): Promise<{ discount: number; normalizedCode: string | null }> {
  const couponRes = calculateCouponDiscount(couponRaw, subTotal);
  if (!couponRes.valid) {
    throw new OrderValidationError(
      `Mã giảm giá "${couponRes.normalizedCode}" không hợp lệ hoặc đã hết hạn`,
      400
    );
  }

  if (!couponRes.coupon) {
    return {
      discount: couponRes.discount,
      normalizedCode: couponRes.normalizedCode,
    };
  }

  const needsPaidCount =
    Boolean(freshUser) &&
    Boolean(couponRes.coupon.minTier) &&
    Boolean(couponRes.coupon.allowPaidOrderBypass);

  const paidOrderCount =
    needsPaidCount && freshUser
      ? await tx.order.count({
          where: {
            userId: freshUser.id,
            deleted: false,
            status: OrderStatus.APPROVED,
            paymentStatus: PaymentStatus.PAID,
            refundStatus: { not: RefundStatus.REFUNDED },
          },
        })
      : 0;

  const memberTier = freshUser
    ? computeMemberTier(freshUser.lifetimePoints).tier
    : null;

  const eligibility = evaluateCouponEligibility(couponRes.coupon, {
    subTotal,
    isAuthenticated: Boolean(freshUser),
    memberTier,
    paidOrderCount,
  });

  if (!eligibility.eligible) {
    const errStatus = eligibility.requiresAuth
      ? 401
      : eligibility.reason?.startsWith("Mã này yêu cầu hạng")
        ? 403
        : 400;
    throw new OrderValidationError(
      eligibility.reason || "Mã giảm giá không đủ điều kiện áp dụng",
      errStatus
    );
  }

  return {
    discount: couponRes.discount,
    normalizedCode: couponRes.normalizedCode,
  };
}

function validateRedeemablePoints(
  postCouponSubTotal: number,
  requestedRedeemPoints: number,
  freshUser: FreshMember | null
): { pointsRedeemed: number; pointsDiscount: number } {
  if (requestedRedeemPoints <= 0 || !freshUser) {
    return { pointsRedeemed: 0, pointsDiscount: 0 };
  }

  const maxBySubTotal = calculateMaxRedeemablePoints(
    postCouponSubTotal,
    Number.MAX_SAFE_INTEGER
  );
  if (requestedRedeemPoints > maxBySubTotal) {
    throw new OrderValidationError(
      postCouponSubTotal === 0
        ? "Không thể quy đổi điểm cho đơn hàng có giá trị sau giảm giá bằng 0đ"
        : `Số điểm quy đổi tối đa cho đơn này là ${maxBySubTotal.toLocaleString("vi-VN")} điểm (tối đa 20% giá trị đơn)`,
      400
    );
  }

  const maxRedeemable = calculateMaxRedeemablePoints(
    postCouponSubTotal,
    freshUser.loyaltyPoints
  );
  if (requestedRedeemPoints > maxRedeemable) {
    throw new InsufficientPointsError();
  }

  return {
    pointsRedeemed: requestedRedeemPoints,
    pointsDiscount: requestedRedeemPoints * POINT_VALUE_VND,
  };
}

async function generateNextOrderCode(
  tx: Prisma.TransactionClient,
  attempt: number
): Promise<string> {
  const latestOrder = await tx.order.findFirst({
    where: { code: { startsWith: "OD" } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  const lastNumber = latestOrder
    ? parseInt(latestOrder.code.replace(/^OD/, ""), 10) || 0
    : 0;
  const baseCode = `OD${String(lastNumber + 1).padStart(6, "0")}`;
  return attempt === 2 ? `${baseCode}${randomUpperAlnum(2)}` : baseCode;
}

function isOrderCodeCollision(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2002" &&
    Array.isArray(err.meta?.target) &&
    err.meta.target.includes("code")
  );
}

async function createOrderInTransaction(
  tx: Prisma.TransactionClient,
  input: ValidatedOrderInput,
  currentUserId: string | null,
  attempt: number
): Promise<{
  createdOrder: CreatedOrderWithItems;
  allOrderPassengers: OrderPassengerInput[];
}> {
  const { subTotal, snapshotItems, allOrderPassengers } =
    await reserveAndSnapshotOrderItems(
      tx,
      input.itemsInput,
      input.validatedPassengers
    );

  const freshUser = await fetchActiveMember(
    tx,
    currentUserId,
    input.requestedRedeemPoints
  );

  const { discount, normalizedCode } = await resolveCouponDiscount(
    tx,
    input.couponRaw,
    subTotal,
    freshUser
  );

  const postCouponSubTotal = Math.max(0, subTotal - discount);
  const { pointsRedeemed, pointsDiscount } = validateRedeemablePoints(
    postCouponSubTotal,
    input.requestedRedeemPoints,
    freshUser
  );
  const total = Math.max(0, postCouponSubTotal - pointsDiscount);
  const nextCode = await generateNextOrderCode(tx, attempt);
  const expiresAt =
    input.paymentMethod === PaymentMethod.CASH
      ? null
      : new Date(Date.now() + ORDER_HOLD_TTL_MS);

  const createdOrder = await tx.order.create({
    data: {
      code: nextCode,
      userId: freshUser?.id ?? null,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      note: input.note,
      subTotal,
      discount,
      couponCode: normalizedCode,
      total,
      pointsRedeemed,
      pointsDiscount,
      pointsEarned: 0,
      paymentMethod: input.paymentMethod,
      paymentStatus: PaymentStatus.UNPAID,
      refundStatus: RefundStatus.NONE,
      status: OrderStatus.INITIAL,
      expiresAt,
      agreedTerms: true,
      items: {
        create: snapshotItems,
      },
    },
    include: {
      items: true,
    },
  });

  if (pointsRedeemed > 0 && freshUser) {
    await redeemPointsForOrderTx(tx, {
      userId: freshUser.id,
      orderId: createdOrder.id,
      orderCode: createdOrder.code,
      pointsToRedeem: pointsRedeemed,
    });
  }

  return { createdOrder, allOrderPassengers };
}

export async function createOrderWithRetry(
  input: ValidatedOrderInput,
  currentUserId: string | null
): Promise<CreateOrderResult> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const txResult = await prisma.$transaction((tx) =>
        createOrderInTransaction(tx, input, currentUserId, attempt)
      );
      return {
        order: txResult.createdOrder,
        passengersSnapshot: txResult.allOrderPassengers,
      };
    } catch (err) {
      if (isOrderCodeCollision(err) && attempt < 2) {
        continue;
      }
      throw err;
    }
  }

  return { order: null, passengersSnapshot: [] };
}
