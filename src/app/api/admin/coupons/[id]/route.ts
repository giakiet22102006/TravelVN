import { NextRequest, NextResponse } from "next/server";
import { CouponDiscountType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

const VALID_TIERS = new Set(["BRONZE", "SILVER", "GOLD"]);

function parseOptionalDate(
  raw: unknown,
  label: string
): Date | null | { error: string } {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return null;
  }
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) {
    return { error: `${label} không hợp lệ` };
  }
  return d;
}

function parseUpdateDiscountFields(body: Record<string, unknown>) {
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
  const minOrderVND = Math.floor(Number(body.minOrderVND ?? 0));
  if (!Number.isFinite(maxDiscountVND) || maxDiscountVND < 0) {
    return { error: "Mức giảm tối đa phải >= 0" };
  }
  if (!Number.isFinite(minOrderVND) || minOrderVND < 0) {
    return { error: "Đơn tối thiểu phải >= 0" };
  }

  return { discountType, value, maxDiscountVND, minOrderVND };
}

function parseUpdateUsageAndDates(body: Record<string, unknown>) {
  let usageLimit: number | null = null;
  if (
    body.usageLimit !== null &&
    body.usageLimit !== undefined &&
    String(body.usageLimit).trim() !== ""
  ) {
    const parsedLimit = Math.floor(Number(body.usageLimit));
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

function validateUpdatePayload(
  body: Record<string, unknown>
): { data?: Prisma.CouponUpdateInput; code?: string; error?: string } {
  const code = String(body.code || "").trim().toUpperCase();
  const title = String(body.title || "").trim();
  const description = String(body.description || "").trim();

  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return {
      error: "Mã giảm giá phải dài 3–32 ký tự (chỉ gồm chữ in hoa, số, - hoặc _)",
    };
  }
  if (!title) return { error: "Tiêu đề khuyến mãi là bắt buộc" };

  const discount = parseUpdateDiscountFields(body);
  if ("error" in discount) return { error: discount.error };

  const schedule = parseUpdateUsageAndDates(body);
  if ("error" in schedule) return { error: schedule.error };

  const rawTier = body.minTier ? String(body.minTier).trim().toUpperCase() : "";
  const minTier = rawTier && VALID_TIERS.has(rawTier) ? rawTier : null;

  return {
    code,
    data: {
      code,
      title,
      description,
      ...discount,
      memberOnly: Boolean(body.memberOnly),
      minTier,
      allowPaidOrderBypass: Boolean(body.allowPaidOrderBypass),
      ...schedule,
      active: Boolean(body.active),
    },
  };
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("coupon_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.coupon.findFirst({
      where: { id, deleted: false },
      select: { id: true, code: true },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy mã giảm giá" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const parsed = validateUpdatePayload(body);
    if (parsed.error || !parsed.data || !parsed.code) {
      return NextResponse.json(
        { message: parsed.error || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    if (parsed.code !== existing.code) {
      const dup = await prisma.coupon.findFirst({
        where: { code: parsed.code, NOT: { id } },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { message: `Mã giảm giá "${parsed.code}" đã tồn tại` },
          { status: 409 }
        );
      }
    }

    const item = await prisma.coupon.update({
      where: { id },
      data: {
        ...parsed.data,
        updatedById: auth.admin.id,
      },
    });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "COUPON_UPDATED",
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

    return NextResponse.json({
      message: `Cập nhật mã ${item.code} thành công!`,
      item,
    });
  } catch (error) {
    logger.error("PUT /api/admin/coupons/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật mã giảm giá" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("coupon_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.coupon.findFirst({
      where: { id, deleted: false },
      select: { id: true, code: true, active: true },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy mã giảm giá" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const nextActive =
      typeof body.active === "boolean" ? body.active : !existing.active;

    const item = await prisma.coupon.update({
      where: { id },
      data: { active: nextActive, updatedById: auth.admin.id },
    });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "COUPON_TOGGLED",
      targetType: "Coupon",
      targetId: item.id,
      meta: { code: item.code, active: nextActive },
      req,
    });

    return NextResponse.json({
      message: nextActive
        ? `Đã kích hoạt mã ${item.code}!`
        : `Đã tạm dừng mã ${item.code}!`,
      item,
    });
  } catch (error) {
    logger.error("PATCH /api/admin/coupons/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi thay đổi trạng thái mã giảm giá" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("coupon_delete");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.coupon.findFirst({
      where: { id, deleted: false },
      select: { id: true, code: true },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy mã giảm giá" },
        { status: 404 }
      );
    }

    await prisma.coupon.update({
      where: { id },
      data: { deleted: true, active: false, updatedById: auth.admin.id },
    });

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "COUPON_DELETED",
      targetType: "Coupon",
      targetId: id,
      meta: { code: existing.code },
      req,
    });

    return NextResponse.json({
      message: `Đã xóa mã giảm giá ${existing.code}!`,
    });
  } catch (error) {
    logger.error("DELETE /api/admin/coupons/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi xóa mã giảm giá" },
      { status: 500 }
    );
  }
}
