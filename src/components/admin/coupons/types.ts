import { CouponDiscountType } from "@prisma/client";

export interface CouponRow {
  id: string;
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
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
}

export interface CouponFormState {
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  value: number;
  maxDiscountVND: number;
  minOrderVND: number;
  memberOnly: boolean;
  minTier: string;
  allowPaidOrderBypass: boolean;
  usageLimit: string;
  startsAt: string;
  expiresAt: string;
  active: boolean;
}

export const DEFAULT_COUPON_FORM: CouponFormState = {
  code: "",
  title: "",
  description: "",
  discountType: CouponDiscountType.FIXED,
  value: 200000,
  maxDiscountVND: 200000,
  minOrderVND: 0,
  memberOnly: false,
  minTier: "",
  allowPaidOrderBypass: false,
  usageLimit: "",
  startsAt: "",
  expiresAt: "",
  active: true,
};

export function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}
