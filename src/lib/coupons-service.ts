import {
  CouponDiscountType,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
  type Coupon,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { evaluateCouponEligibility, type CouponDefinition } from "@/lib/knowledge/coupons";
import type { MemberTier } from "@/types/ota";

export interface CouponPricedItem {
  tourId: string;
  categoryId?: string;
  lineTotal: number;
}

export interface DbCouponSummary extends CouponDefinition {
  id: string;
  minOrderVND: number;
  memberOnly: boolean;
  allowPaidOrderBypass: boolean;
  applicableCategoryIds: string[];
  applicableTourIds: string[];
  usageLimit: number | null;
  usedCount: number;
  startsAt: Date | null;
  expiresAt: Date | null;
}

export interface ValidateDbCouponParams {
  rawCode: string;
  subTotal: number;
  isAuthenticated: boolean;
  memberTier?: MemberTier | null;
  paidOrderCount?: number;
  tourIds?: string[];
  categoryIds?: string[];
  items?: CouponPricedItem[];
  tx?: Prisma.TransactionClient;
  now?: Date;
}

export interface ValidateDbCouponResult {
  valid: boolean;
  normalizedCode: string | null;
  discount: number;
  couponId: string | null;
  coupon: DbCouponSummary | null;
  requiresAuth?: boolean;
  errorStatus?: number;
  reason?: string;
}

function toStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item).trim()).filter(Boolean);
}

function toMemberTier(raw: string | null): MemberTier | undefined {
  if (raw === "BRONZE" || raw === "SILVER" || raw === "GOLD") {
    return raw;
  }
  return undefined;
}

function mapCouponRecord(row: Coupon): DbCouponSummary {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description,
    discountType: row.discountType === CouponDiscountType.PERCENT ? "percent" : "fixed",
    value: row.value,
    maxDiscountVND: row.maxDiscountVND,
    minOrderVND: row.minOrderVND,
    memberOnly: row.memberOnly,
    minTier: toMemberTier(row.minTier),
    allowPaidOrderBypass: row.allowPaidOrderBypass,
    applicableCategoryIds: toStringArray(row.applicableCategoryIds),
    applicableTourIds: toStringArray(row.applicableTourIds),
    usageLimit: row.usageLimit,
    usedCount: row.usedCount,
    startsAt: row.startsAt,
    expiresAt: row.expiresAt,
    active: row.active,
  };
}

function computeDiscountAmount(coupon: DbCouponSummary, subTotal: number): number {
  if (!Number.isFinite(subTotal) || subTotal <= 0) return 0;
  const rawDiscount =
    coupon.discountType === "fixed" ? coupon.value : Math.round((subTotal * coupon.value) / 100);
  return Math.min(rawDiscount, coupon.maxDiscountVND, subTotal);
}

export async function countUserEligiblePaidOrders(
  client: Prisma.TransactionClient | typeof prisma,
  userId: string
): Promise<number> {
  return client.order.count({
    where: {
      userId,
      deleted: false,
      status: OrderStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      refundStatus: { not: RefundStatus.REFUNDED },
    },
  });
}

function computeScopedItemsSubTotal(
  coupon: DbCouponSummary,
  items: CouponPricedItem[]
): { ok: true; eligibleSubTotal: number } | { ok: false; status: number; reason: string } {
  const hasTourScope = coupon.applicableTourIds.length > 0;
  const hasCategoryScope = coupon.applicableCategoryIds.length > 0;
  const allowedTours = new Set(coupon.applicableTourIds);
  const allowedCategories = new Set(coupon.applicableCategoryIds);

  let eligibleSubTotal = 0;
  let anyTourMatch = !hasTourScope;
  let anyCategoryMatch = !hasCategoryScope;

  for (const item of items) {
    const tourOk = !hasTourScope || allowedTours.has(item.tourId);
    const catOk =
      !hasCategoryScope || Boolean(item.categoryId && allowedCategories.has(item.categoryId));
    if (tourOk) anyTourMatch = true;
    if (catOk) anyCategoryMatch = true;
    if (tourOk && catOk && Number.isFinite(item.lineTotal) && item.lineTotal > 0) {
      eligibleSubTotal += item.lineTotal;
    }
  }

  if (eligibleSubTotal > 0) {
    return { ok: true, eligibleSubTotal };
  }

  if (!anyTourMatch) {
    return {
      ok: false,
      status: 400,
      reason: "Mã giảm giá không áp dụng cho tour đã chọn.",
    };
  }
  if (!anyCategoryMatch) {
    return {
      ok: false,
      status: 400,
      reason: "Mã giảm giá không áp dụng cho danh mục tour đã chọn.",
    };
  }
  return {
    ok: false,
    status: 400,
    reason: "Mã giảm giá không áp dụng cho các tour đã chọn.",
  };
}

function checkLegacyScopeIds(
  coupon: DbCouponSummary,
  params: ValidateDbCouponParams
): { ok: true; eligibleSubTotal: number } | { ok: false; status: number; reason: string } {
  if (coupon.applicableTourIds.length > 0 && params.tourIds?.length) {
    const allowed = new Set(coupon.applicableTourIds);
    if (!params.tourIds.some((id) => allowed.has(id))) {
      return {
        ok: false,
        status: 400,
        reason: "Mã giảm giá không áp dụng cho tour đã chọn.",
      };
    }
  }
  if (coupon.applicableCategoryIds.length > 0 && params.categoryIds?.length) {
    const allowed = new Set(coupon.applicableCategoryIds);
    if (!params.categoryIds.some((id) => allowed.has(id))) {
      return {
        ok: false,
        status: 400,
        reason: "Mã giảm giá không áp dụng cho danh mục tour đã chọn.",
      };
    }
  }
  return { ok: true, eligibleSubTotal: params.subTotal };
}

function checkCouponScopeAndWindow(
  coupon: DbCouponSummary,
  params: ValidateDbCouponParams,
  now: Date
): { ok: true; eligibleSubTotal: number } | { ok: false; status: number; reason: string } {
  if (coupon.startsAt && coupon.startsAt > now) {
    return {
      ok: false,
      status: 400,
      reason: "Mã giảm giá chưa đến thời gian áp dụng.",
    };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return {
      ok: false,
      status: 400,
      reason: "Mã giảm giá đã hết hạn sử dụng.",
    };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return {
      ok: false,
      status: 409,
      reason: "Mã giảm giá đã hết lượt sử dụng.",
    };
  }

  const hasScope = coupon.applicableTourIds.length > 0 || coupon.applicableCategoryIds.length > 0;

  if (hasScope && params.items?.length) {
    return computeScopedItemsSubTotal(coupon, params.items);
  }

  return checkLegacyScopeIds(coupon, params);
}

export async function findActiveCouponInDb(
  rawCode: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<DbCouponSummary | null> {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;

  const row = await client.coupon.findFirst({
    where: {
      code: normalized,
      deleted: false,
      active: true,
    },
  });

  return row ? mapCouponRecord(row) : null;
}

export async function listActivePublicCouponsInDb(
  now: Date = new Date()
): Promise<DbCouponSummary[]> {
  const rows = await prisma.coupon.findMany({
    where: {
      deleted: false,
      active: true,
    },
    orderBy: [{ createdAt: "asc" }],
  });

  return rows.map(mapCouponRecord).filter((c) => {
    if (c.startsAt && c.startsAt > now) return false;
    if (c.expiresAt && c.expiresAt < now) return false;
    if (c.usageLimit !== null && c.usedCount >= c.usageLimit) return false;
    return true;
  });
}

export async function validateAndCalculateDbCoupon(
  params: ValidateDbCouponParams
): Promise<ValidateDbCouponResult> {
  const normalized = params.rawCode.trim().toUpperCase();
  if (!normalized) {
    return {
      valid: true,
      normalizedCode: null,
      discount: 0,
      couponId: null,
      coupon: null,
    };
  }

  const client = params.tx ?? prisma;
  const now = params.now ?? new Date();
  const coupon = await findActiveCouponInDb(normalized, client);

  if (!coupon) {
    return {
      valid: false,
      normalizedCode: normalized,
      discount: 0,
      couponId: null,
      coupon: null,
      errorStatus: 400,
      reason: `Mã giảm giá "${normalized}" không hợp lệ hoặc đã hết hạn`,
    };
  }

  const scopeCheck = checkCouponScopeAndWindow(coupon, params, now);
  if (!scopeCheck.ok) {
    return {
      valid: false,
      normalizedCode: normalized,
      discount: 0,
      couponId: null,
      coupon,
      errorStatus: scopeCheck.status,
      reason: scopeCheck.reason,
    };
  }

  const eligibleSubTotal = scopeCheck.eligibleSubTotal;
  const eligibility = evaluateCouponEligibility(coupon, {
    subTotal: eligibleSubTotal,
    isAuthenticated: params.isAuthenticated,
    memberTier: params.memberTier,
    paidOrderCount: params.paidOrderCount,
  });

  if (!eligibility.eligible) {
    const errorStatus = eligibility.requiresAuth
      ? 401
      : eligibility.reason?.startsWith("Mã này yêu cầu hạng")
        ? 403
        : 400;
    return {
      valid: false,
      normalizedCode: normalized,
      discount: 0,
      couponId: null,
      coupon,
      requiresAuth: eligibility.requiresAuth,
      errorStatus,
      reason: eligibility.reason || "Mã giảm giá không đủ điều kiện áp dụng",
    };
  }

  const discount = computeDiscountAmount(coupon, eligibleSubTotal);
  return {
    valid: true,
    normalizedCode: normalized,
    discount,
    couponId: coupon.id,
    coupon,
  };
}

/**
 * Race-safe coupon usage reservation using PostgreSQL row-level `FOR UPDATE`
 * locking inside an open transaction so concurrent requests cannot exceed
 * `usageLimit` (TOCTOU safe).
 */
export async function reserveCouponUsageTx(
  tx: Prisma.TransactionClient,
  couponId: string
): Promise<boolean> {
  await tx.$executeRaw`SELECT "id" FROM "Coupon" WHERE "id" = ${couponId} FOR UPDATE`;

  const row = await tx.coupon.findFirst({
    where: { id: couponId, deleted: false, active: true },
    select: { id: true, usageLimit: true, usedCount: true },
  });

  if (!row) return false;
  if (row.usageLimit !== null && row.usedCount >= row.usageLimit) {
    return false;
  }

  await tx.coupon.update({
    where: { id: row.id },
    data: { usedCount: { increment: 1 } },
  });
  return true;
}

/**
 * Safely decrements `usedCount` when an unpaid order using a coupon is
 * cancelled or its hold expires, never letting `usedCount` drop below 0.
 */
export async function releaseCouponUsageTx(
  tx: Prisma.TransactionClient,
  couponCode: string | null | undefined
): Promise<void> {
  const normalized = couponCode?.trim().toUpperCase();
  if (!normalized) return;

  await tx.coupon.updateMany({
    where: {
      code: normalized,
      usedCount: { gt: 0 },
    },
    data: {
      usedCount: { decrement: 1 },
    },
  });
}

/**
 * Re-claims a coupon usage slot under a row-level `FOR UPDATE` lock when a
 * previously cancelled unpaid order is reopened (admin reopen or late webhook).
 */
export async function reclaimCouponUsageOnReopenTx(
  tx: Prisma.TransactionClient,
  couponCode: string | null | undefined,
  options?: { enforceLimit?: boolean }
): Promise<boolean> {
  const normalized = couponCode?.trim().toUpperCase();
  if (!normalized) return true;

  await tx.$executeRaw`SELECT "id" FROM "Coupon" WHERE "code" = ${normalized} FOR UPDATE`;

  const row = await tx.coupon.findUnique({
    where: { code: normalized },
    select: { id: true, usageLimit: true, usedCount: true },
  });

  if (!row) {
    return true;
  }

  if (
    options?.enforceLimit !== false &&
    row.usageLimit !== null &&
    row.usedCount >= row.usageLimit
  ) {
    return false;
  }

  await tx.coupon.update({
    where: { id: row.id },
    data: { usedCount: { increment: 1 } },
  });
  return true;
}
