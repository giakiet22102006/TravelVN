"use client";

import React from "react";
import Link from "next/link";
import { Coins, Lock, Tag, X } from "lucide-react";
import {
  evaluateCouponEligibility,
  type CouponDefinition,
  type CouponEligibilityContext,
} from "@/lib/knowledge/coupons";
import { POINT_VALUE_VND } from "@/lib/loyalty";
import { formatCurrencyVND } from "@/lib/format";
import type { CouponFeedback } from "./types";

interface CouponLoyaltyPanelProps {
  couponInput: string;
  onCouponInputChange: (value: string) => void;
  appliedCoupon: string;
  couponFeedback: CouponFeedback | null;
  activeCouponList: CouponDefinition[];
  couponContext: CouponEligibilityContext;
  onApplyCoupon: (e: React.FormEvent) => void;
  onClearCoupon: () => void;
  onSelectCouponCard: (coupon: CouponDefinition) => void;
  isAuthenticated: boolean;
  availablePoints: number;
  maxRedeemablePoints: number;
  effectiveRedeemPoints: number;
  pointsDiscount: number;
  usePoints: boolean;
  onToggleUsePoints: (checked: boolean) => void;
  onRedeemPointsChange: (value: number) => void;
}

export function CouponLoyaltyPanel({
  couponInput,
  onCouponInputChange,
  appliedCoupon,
  couponFeedback,
  activeCouponList,
  couponContext,
  onApplyCoupon,
  onClearCoupon,
  onSelectCouponCard,
  isAuthenticated,
  availablePoints,
  maxRedeemablePoints,
  effectiveRedeemPoints,
  pointsDiscount,
  usePoints,
  onToggleUsePoints,
  onRedeemPointsChange,
}: CouponLoyaltyPanelProps) {
  const showClearCouponBtn = Boolean(appliedCoupon || couponInput);

  return (
    <div className="flex-1 min-w-0 space-y-4">
      <div>
        <form onSubmit={onApplyCoupon} className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Tag className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Mã giảm giá"
              value={couponInput}
              onChange={(e) => onCouponInputChange(e.target.value)}
              placeholder={
                activeCouponList[0]
                  ? `Nhập mã (vd: ${activeCouponList[0].code})`
                  : "Nhập mã giảm giá"
              }
              className={`w-full h-[42px] pl-9 rounded-[8px] border border-strong text-[13px] text-ink uppercase placeholder:normal-case placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
                showClearCouponBtn ? "pr-10" : "pr-3"
              }`}
            />
            {showClearCouponBtn && (
              <button
                type="button"
                onClick={onClearCoupon}
                title="Xóa mã giảm giá"
                aria-label="Xóa mã giảm giá"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-status-danger transition-colors rounded"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-4 h-[42px] rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 shrink-0"
          >
            Dùng Mã
          </button>
        </form>

        {couponFeedback && (
          <p
            className={`mt-2 text-[12px] font-medium tabular-nums ${
              couponFeedback.type === "success"
                ? "text-client-primary"
                : "text-status-danger"
            }`}
          >
            {couponFeedback.text}
          </p>
        )}

        {/* Interactive Coupon Cards */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {activeCouponList.map((coupon) => {
            const elig = evaluateCouponEligibility(coupon, couponContext);
            const isApplied = appliedCoupon === coupon.code && elig.eligible;
            const discountBadge =
              coupon.discountType === "fixed"
                ? `-${coupon.maxDiscountVND.toLocaleString("vi-VN")}đ`
                : `-${coupon.value}%`;

            if (elig.requiresAuth) {
              return (
                <div
                  key={coupon.code}
                  className="rounded-[10px] border border-subtle bg-surface-page p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-ink tabular-nums">
                      <Lock className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                      <span>{coupon.code}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-muted text-ink-muted text-[11px] font-bold tabular-nums">
                      {discountBadge}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-ink-muted leading-snug">
                    {coupon.title}
                    {coupon.minOrderVND
                      ? ` • Đơn từ ${coupon.minOrderVND.toLocaleString("vi-VN")}đ`
                      : ""}
                  </p>
                  <Link
                    href="/login?next=/checkout"
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-client-primary hover:underline"
                  >
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Đăng nhập để mở khóa</span>
                  </Link>
                </div>
              );
            }

            return (
              <button
                key={coupon.code}
                type="button"
                disabled={!elig.eligible}
                onClick={() => onSelectCouponCard(coupon)}
                className={`text-left rounded-[10px] border p-3 space-y-1 transition-colors ${
                  isApplied
                    ? "bg-client-soft border-client-primary text-client-primary"
                    : elig.eligible
                      ? "bg-surface-page border-subtle hover:border-client-border text-ink"
                      : "bg-surface-page border-subtle opacity-70 cursor-not-allowed text-ink-muted"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-bold tabular-nums">
                    {coupon.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      isApplied
                        ? "bg-client-primary text-white"
                        : "bg-client-soft text-client-accent"
                    }`}
                  >
                    {isApplied ? "Đang dùng" : discountBadge}
                  </span>
                </div>
                <p className="text-[11.5px] text-ink-muted leading-snug">
                  {coupon.title}
                  {coupon.memberOnly ? " • Thành viên" : ""}
                </p>
                {!elig.eligible && elig.reason && (
                  <p className="text-[11px] text-status-warn font-medium leading-snug">
                    {elig.reason}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loyalty Points Redemption (logged-in users with points > 0) */}
      {isAuthenticated && availablePoints > 0 && (
        <div className="rounded-[12px] border border-client-border bg-client-soft/60 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={usePoints}
                onChange={(e) => onToggleUsePoints(e.target.checked)}
                className="w-4 h-4 accent-client-primary rounded shrink-0"
              />
              <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-client-primary">
                <Coins className="w-4 h-4 shrink-0" />
                <span>Dùng điểm thưởng VN.TRAVEL</span>
              </span>
            </label>
            <span className="text-[12px] font-semibold text-ink tabular-nums">
              Số dư: {availablePoints.toLocaleString("vi-VN")} điểm (=
              {" "}
              {formatCurrencyVND(availablePoints * POINT_VALUE_VND)})
            </span>
          </div>

          <p className="text-[12px] text-ink-muted tabular-nums">
            1 điểm = {formatCurrencyVND(POINT_VALUE_VND)} • Dùng tối đa{" "}
            <strong className="text-ink">
              {maxRedeemablePoints.toLocaleString("vi-VN")} điểm
            </strong>{" "}
            (20% giá trị đơn sau mã giảm giá).
          </p>

          {usePoints &&
            (maxRedeemablePoints === 0 ? (
              <p className="text-[12px] text-status-warn font-medium">
                Giá trị đơn hàng hiện tại chưa đủ để quy đổi điểm (tối thiểu{" "}
                {formatCurrencyVND(5_000)}).
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="cart-redeem-points"
                    className="text-[12.5px] font-medium text-ink"
                  >
                    Điểm quy đổi:
                  </label>
                  <input
                    id="cart-redeem-points"
                    type="number"
                    min={0}
                    max={maxRedeemablePoints}
                    value={effectiveRedeemPoints}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      if (!Number.isFinite(raw)) {
                        onRedeemPointsChange(0);
                        return;
                      }
                      onRedeemPointsChange(
                        Math.min(
                          maxRedeemablePoints,
                          Math.max(0, Math.floor(raw))
                        )
                      );
                    }}
                    className="w-[104px] h-[36px] px-2.5 rounded-[8px] border border-strong bg-white text-[13px] font-bold text-ink tabular-nums focus:outline-none focus:border-client-primary"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onRedeemPointsChange(maxRedeemablePoints)}
                  className="px-3 h-[36px] rounded-[8px] border border-client-primary bg-white text-client-primary hover:bg-client-soft text-[12px] font-semibold transition-colors"
                >
                  Dùng tối đa
                </button>

                {pointsDiscount > 0 && (
                  <span className="text-[12.5px] font-bold text-client-accent tabular-nums">
                    Giảm -{formatCurrencyVND(pointsDiscount)}
                  </span>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
