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
  countUserEligiblePaidOrders,
  findActiveCouponInDb,
  reserveCouponUsageTx,
  validateAndCalculateDbCoupon,
  type CouponPricedItem,
} from "@/lib/coupons-service";
import {
  calculateMaxRedeemablePoints,
  computeMemberTier,
  InsufficientPointsError,
  POINT_VALUE_VND,
  redeemPointsForOrderTx,
} from "@/lib/loyalty";
import { ORDER_HOLD_TTL_MS } from "@/lib/order-holds";
import type { OrderPassengerInput } from "@/types/ota";
import { OrderValidationError, type ValidatedOrderInput } from "@/lib/orders/order-errors";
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
    throw new OrderValidationError("Tài khoản thành viên không khả dụng để đổi điểm", 403);
  }

  return freshUser;
}

function buildPricedItemsFromSnapshots(
  snapshotItems: Prisma.OrderItemCreateWithoutOrderInput[],
  categoryByTourId: Map<string, string>
): CouponPricedItem[] {
  const pricedItems: CouponPricedItem[] = [];
  for (const item of snapshotItems) {
    const tourId = (item.tour as { connect?: { id?: string } } | undefined)?.connect?.id;
    if (!tourId) continue;
    const lineTotal =
      (item.quantityAdult ?? 0) * (item.priceNewAdult ?? 0) +
      (item.quantityChild ?? 0) * (item.priceNewChild ?? 0) +
      (item.quantityBaby ?? 0) * (item.priceNewBaby ?? 0) +
      (item.singleRoomCount ?? 0) * (item.singleRoomSurcharge ?? 0);
    pricedItems.push({
      tourId,
      categoryId: categoryByTourId.get(tourId),
      lineTotal,
    });
  }
  return pricedItems;
}

async function resolveCouponDiscount(
  tx: Prisma.TransactionClient,
  couponRaw: string,
  subTotal: number,
  freshUser: FreshMember | null,
  tourIds: string[],
  snapshotItems: Prisma.OrderItemCreateWithoutOrderInput[]
): Promise<{ discount: number; normalizedCode: string | null }> {
  const normalized = couponRaw.trim().toUpperCase();
  if (!normalized) {
    return { discount: 0, normalizedCode: null };
  }

  const couponMeta = await findActiveCouponInDb(normalized, tx);
  const needsPaidCount =
    Boolean(freshUser) && Boolean(couponMeta?.minTier) && Boolean(couponMeta?.allowPaidOrderBypass);

  const [paidOrderCount, tourRows] = await Promise.all([
    needsPaidCount && freshUser
      ? countUserEligiblePaidOrders(tx, freshUser.id)
      : Promise.resolve(0),
    tourIds.length > 0
      ? tx.tour.findMany({
          where: { id: { in: tourIds } },
          select: { id: true, categoryId: true },
        })
      : Promise.resolve([]),
  ]);

  const categoryByTourId = new Map(tourRows.map((t) => [t.id, t.categoryId]));
  const categoryIds = Array.from(new Set(tourRows.map((t) => t.categoryId)));
  const pricedItems = buildPricedItemsFromSnapshots(snapshotItems, categoryByTourId);
  const memberTier = freshUser ? computeMemberTier(freshUser.lifetimePoints).tier : null;

  const res = await validateAndCalculateDbCoupon({
    rawCode: normalized,
    subTotal,
    isAuthenticated: Boolean(freshUser),
    memberTier,
    paidOrderCount,
    tourIds,
    categoryIds,
    items: pricedItems.length > 0 ? pricedItems : undefined,
    tx,
  });

  if (!res.valid) {
    throw new OrderValidationError(
      res.reason || "Mã giảm giá không đủ điều kiện áp dụng",
      res.errorStatus ?? 400
    );
  }

  if (res.couponId) {
    const reserved = await reserveCouponUsageTx(tx, res.couponId);
    if (!reserved) {
      throw new OrderValidationError("Mã giảm giá vừa hết lượt sử dụng, vui lòng thử mã khác", 409);
    }
  }

  return {
    discount: res.discount,
    normalizedCode: res.normalizedCode,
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

  const maxBySubTotal = calculateMaxRedeemablePoints(postCouponSubTotal, Number.MAX_SAFE_INTEGER);
  if (requestedRedeemPoints > maxBySubTotal) {
    throw new OrderValidationError(
      postCouponSubTotal === 0
        ? "Không thể quy đổi điểm cho đơn hàng có giá trị sau giảm giá bằng 0đ"
        : `Số điểm quy đổi tối đa cho đơn này là ${maxBySubTotal.toLocaleString("vi-VN")} điểm (tối đa 20% giá trị đơn)`,
      400
    );
  }

  const maxRedeemable = calculateMaxRedeemablePoints(postCouponSubTotal, freshUser.loyaltyPoints);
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

  const lastNumber = latestOrder ? parseInt(latestOrder.code.replace(/^OD/, ""), 10) || 0 : 0;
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
  const { subTotal, snapshotItems, allOrderPassengers } = await reserveAndSnapshotOrderItems(
    tx,
    input.itemsInput,
    input.validatedPassengers
  );

  const freshUser = await fetchActiveMember(tx, currentUserId, input.requestedRedeemPoints);

  const requestedTourIds = Array.from(
    new Set(input.itemsInput.map((item) => String(item.tourId || "").trim()).filter(Boolean))
  );
  const { discount, normalizedCode } = await resolveCouponDiscount(
    tx,
    input.couponRaw,
    subTotal,
    freshUser,
    requestedTourIds,
    snapshotItems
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
    input.paymentMethod === PaymentMethod.CASH ? null : new Date(Date.now() + ORDER_HOLD_TTL_MS);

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
      ...(input.vatInvoice
        ? { vatInvoice: input.vatInvoice as unknown as Prisma.InputJsonValue }
        : {}),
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
