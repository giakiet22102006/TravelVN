import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import {
  countUserEligiblePaidOrders,
  listActivePublicCouponsInDb,
  validateAndCalculateDbCoupon,
  type CouponPricedItem,
} from "@/lib/coupons-service";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function parseAndEnrichCouponItems(
  rawItems: unknown
): Promise<CouponPricedItem[] | undefined> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return undefined;
  }

  const parsed: CouponPricedItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const tourId = typeof record.tourId === "string" ? record.tourId.trim() : "";
    const lineTotal = Number(record.lineTotal ?? 0);
    const categoryId =
      typeof record.categoryId === "string" && record.categoryId.trim()
        ? record.categoryId.trim()
        : undefined;
    if (!tourId || !Number.isFinite(lineTotal) || lineTotal < 0) continue;
    parsed.push({ tourId, categoryId, lineTotal });
  }

  if (parsed.length === 0) return undefined;

  const missingCatTourIds = Array.from(
    new Set(parsed.filter((item) => !item.categoryId).map((item) => item.tourId))
  );
  if (missingCatTourIds.length === 0) {
    return parsed;
  }

  const tourRows = await prisma.tour.findMany({
    where: { id: { in: missingCatTourIds } },
    select: { id: true, categoryId: true },
  });
  const catByTourId = new Map(tourRows.map((t) => [t.id, t.categoryId]));
  return parsed.map((item) => ({
    ...item,
    categoryId: item.categoryId ?? catByTourId.get(item.tourId),
  }));
}

export async function GET() {
  try {
    const coupons = await listActivePublicCouponsInDb();
    return NextResponse.json({ coupons });
  } catch (error) {
    logger.error("GET /api/client/coupons/validate error:", error);
    return NextResponse.json({ message: "Không thể tải danh sách mã giảm giá" }, { status: 500 });
  }
}

function toOptionalStringArray(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((id): id is string => typeof id === "string" && id.length > 0);
}

function deriveEffectiveScopeIds(
  providedTourIds: string[] | undefined,
  providedCategoryIds: string[] | undefined,
  items: CouponPricedItem[] | undefined
): { tourIds?: string[]; categoryIds?: string[] } {
  const tourIds =
    providedTourIds ?? (items ? Array.from(new Set(items.map((i) => i.tourId))) : undefined);
  const categoryIds =
    providedCategoryIds ??
    (items
      ? Array.from(
          new Set(items.map((i) => i.categoryId).filter((id): id is string => Boolean(id)))
        )
      : undefined);
  return { tourIds, categoryIds };
}

function invalidRequestResponse(reason: string) {
  return NextResponse.json(
    {
      valid: false,
      eligible: false,
      discount: 0,
      coupon: null,
      reason,
    },
    { status: 400 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateLimit = await checkRateLimitAsync(`coupons:validate:${ip}`, 30, 60_000);
    if (!rateLimit.allowed) {
      return rateLimitExceededResponse(rateLimit.retryAfterSec);
    }

    const rawBody: unknown = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return invalidRequestResponse("Dữ liệu yêu cầu không hợp lệ.");
    }

    const body = rawBody as Record<string, unknown>;
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!code) {
      return invalidRequestResponse("Vui lòng nhập mã giảm giá.");
    }

    const subTotal = Number(body.subTotal ?? 0);
    const [currentUser, items] = await Promise.all([
      getCurrentUser(),
      parseAndEnrichCouponItems(body.items),
    ]);

    const paidOrderCount = currentUser
      ? await countUserEligiblePaidOrders(prisma, currentUser.id)
      : 0;

    const { tourIds, categoryIds } = deriveEffectiveScopeIds(
      toOptionalStringArray(body.tourIds),
      toOptionalStringArray(body.categoryIds),
      items
    );

    const result = await validateAndCalculateDbCoupon({
      rawCode: code,
      subTotal: Number.isFinite(subTotal) ? Math.max(0, subTotal) : 0,
      isAuthenticated: Boolean(currentUser),
      memberTier: currentUser?.memberTier ?? "BRONZE",
      paidOrderCount,
      tourIds,
      categoryIds,
      items,
    });

    return NextResponse.json({
      valid: result.valid,
      eligible: result.valid,
      discount: result.discount,
      coupon: result.coupon,
      reason: result.reason,
      requiresAuth: Boolean(result.requiresAuth),
    });
  } catch (error) {
    logger.error("POST /api/client/coupons/validate error:", error);
    return NextResponse.json({ message: "Lỗi kiểm tra mã giảm giá" }, { status: 500 });
  }
}
