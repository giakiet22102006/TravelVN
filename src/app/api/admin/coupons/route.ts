import { NextRequest, NextResponse } from "next/server";
import { CouponDiscountType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

const VALID_TIERS = new Set(["BRONZE", "SILVER", "GOLD"]);

interface ParsedCouponPayload {
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  value: number;
  maxDiscountVND: number;
  minOrderVND: number;
  memberOnly: boolean;
  minTier: string | null;
  allowPaidOrderBypass: boolean;
  usageLimit: number | null;
  startsAt: Date | null;
  expiresAt: Date | null;
  active: boolean;
}

function parseOptionalDate(raw: unknown, fieldLabel: string): Date | null | { error: string } {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return null;
  }
  const parsed = new Date(String(raw));
  if (Number.isNaN(parsed.getTime())) {
    return { error: `${fieldLabel} không hợp lệ` };
  }
  return parsed;
}

function parseCouponDiscountFields(body: Record<string, unknown>) {
  const discountType: CouponDiscountType =
    body.discountType === CouponDiscountType.PERCENT
      ? CouponDiscountType.PERCENT
      : CouponDiscountType.FIXED;

  const value = Math.floor(Number(body.value));
  if (!Number.isFinite(value) || value <= 0) {
    return { error: "Giá trị giảm phải lớn hơn 0" };
  }
  if (discountType === CouponDiscountType.PERCENT && value > 100) {
    return { error: "Giảm theo phần trăm không được vượt quá 100%" };
  }

  const maxDiscountVND = Math.floor(Number(body.maxDiscountVND ?? value));
  if (!Number.isFinite(maxDiscountVND) || maxDiscountVND < 0) {
    return { error: "Mức giảm tối đa phải lớn hơn hoặc bằng 0" };
  }

  const minOrderVND = Math.floor(Number(body.minOrderVND ?? 0));
  if (!Number.isFinite(minOrderVND) || minOrderVND < 0) {
    return { error: "Giá trị đơn tối thiểu phải lớn hơn hoặc bằng 0" };
  }

  return { discountType, value, maxDiscountVND, minOrderVND };
}

function parseCouponUsageAndDates(body: Record<string, unknown>) {
  const rawLimit = body.usageLimit;
  let usageLimit: number | null = null;
  if (
    rawLimit !== null &&
    rawLimit !== undefined &&
    String(rawLimit).trim() !== ""
  ) {
    const parsedLimit = Math.floor(Number(rawLimit));
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      return { error: "Giới hạn lượt dùng phải >= 1 hoặc để trống" };
    }
    usageLimit = parsedLimit;
  }

  const startsAt = parseOptionalDate(body.startsAt, "Ngày bắt đầu");
  if (startsAt && "error" in startsAt) return { error: startsAt.error };
  const expiresAt = parseOptionalDate(body.expiresAt, "Ngày hết hạn");
  if (expiresAt && "error" in expiresAt) return { error: expiresAt.error };
  if (startsAt && expiresAt && expiresAt < startsAt) {
    return { error: "Ngày hết hạn phải sau ngày bắt đầu" };
  }

  return { usageLimit, startsAt, expiresAt };
}

function parseCouponBody(
  body: Record<string, unknown>
): { data?: ParsedCouponPayload; error?: string } {
  const code = String(body.code || "").trim().toUpperCase();
  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();

  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return {
      error: "Mã giảm giá phải dài 3–32 ký tự (chỉ gồm chữ in hoa, số, - hoặc _)",
    };
  }
  if (!title) {
    return { error: "Tiêu đề khuyến mãi là bắt buộc" };
  }

  const discount = parseCouponDiscountFields(body);
  if ("error" in discount) return { error: discount.error };

  const schedule = parseCouponUsageAndDates(body);
  if ("error" in schedule) return { error: schedule.error };

  const rawTier = body.minTier ? String(body.minTier).trim().toUpperCase() : "";
  const minTier = rawTier && VALID_TIERS.has(rawTier) ? rawTier : null;

  return {
    data: {
      code,
      title,
      description,
      ...discount,
      memberOnly: Boolean(body.memberOnly),
      minTier,
      allowPaidOrderBypass: Boolean(body.allowPaidOrderBypass),
      ...schedule,
      active: body.active !== false,
    },
  };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin("coupon_view");
    if (auth.error) return auth.error;

    const { searchParams } = req.nextUrl;
    const activeParam = searchParams.get("active");
    const search = searchParams.get("search")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 20))
    );

    const where: Prisma.CouponWhereInput = { deleted: false };
    if (activeParam === "true") where.active = true;
    if (activeParam === "false") where.active = false;
    if (search) {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        orderBy: [{ active: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.coupon.count({ where }),
    ]);

    return NextResponse.json({ items, total, page, limit });
  } catch (error) {
    logger.error("GET /api/admin/coupons error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách mã giảm giá" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin("coupon_create");
    if (auth.error) return auth.error;

    const body = (await req.json()) as Record<string, unknown>;
    const parsed = parseCouponBody(body);
    if (parsed.error || !parsed.data) {
      return NextResponse.json(
        { message: parsed.error || "Dữ liệu mã giảm giá không hợp lệ" },
        { status: 400 }
      );
    }

    const existing = await prisma.coupon.findUnique({
      where: { code: parsed.data.code },
      select: { id: true, deleted: true },
    });
    if (existing && !existing.deleted) {
      return NextResponse.json(
        { message: `Mã giảm giá "${parsed.data.code}" đã tồn tại` },
        { status: 409 }
      );
    }

    const item = existing
      ? await prisma.coupon.update({
          where: { id: existing.id },
          data: {
            ...parsed.data,
            deleted: false,
            updatedById: auth.admin.id,
          },
        })
      : await prisma.coupon.create({
          data: {
            ...parsed.data,
            createdById: auth.admin.id,
            updatedById: auth.admin.id,
          },
        });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "COUPON_CREATED",
      targetType: "Coupon",
      targetId: item.id,
      meta: {
        code: item.code,
        discountType: item.discountType,
        value: item.value,
        active: item.active,
      },
      req,
    });

    return NextResponse.json(
      { message: `Tạo mã giảm giá ${item.code} thành công!`, item },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "Mã giảm giá đã tồn tại" },
        { status: 409 }
      );
    }
    logger.error("POST /api/admin/coupons error:", error);
    return NextResponse.json(
      { message: "Lỗi khi tạo mã giảm giá" },
      { status: 500 }
    );
  }
}
