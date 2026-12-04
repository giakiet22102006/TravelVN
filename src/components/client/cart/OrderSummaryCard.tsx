"use client";

import React from "react";
import type { CartItem } from "@/components/client/CartContext";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";

interface CartPriceSummaryProps {
  checkedSubTotal: number;
  discount: number;
  pointsDiscount: number;
  effectiveRedeemPoints: number;
  finalTotal: number;
}

export function CartPriceSummary({
  checkedSubTotal,
  discount,
  pointsDiscount,
  effectiveRedeemPoints,
  finalTotal,
}: CartPriceSummaryProps) {
  return (
    <div className="lg:min-w-[300px] space-y-2 text-[14px] tabular-nums shrink-0">
      <div className="flex items-center justify-between gap-4">
        <span className="text-ink-muted">Tạm tính:</span>
        <span className="font-semibold text-ink tabular-nums">
          {formatCurrencyVND(checkedSubTotal)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-ink-muted">Giảm giá:</span>
        <span className="font-semibold text-client-accent tabular-nums">
          -{formatCurrencyVND(discount)}
        </span>
      </div>
      {pointsDiscount > 0 && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-ink-muted">
            Giảm từ điểm thưởng ({effectiveRedeemPoints.toLocaleString("vi-VN")}{" "}
            điểm):
          </span>
          <span className="font-semibold text-client-accent tabular-nums">
            -{formatCurrencyVND(pointsDiscount)}
          </span>
        </div>
      )}
      <div className="pt-2 border-t border-subtle flex items-center justify-between gap-4">
        <span className="font-bold text-ink">Thanh toán:</span>
        <span className="text-[22px] font-extrabold text-client-accent tabular-nums">
          {formatCurrencyVND(finalTotal)}
        </span>
      </div>
    </div>
  );
}

interface CompactOrderSummaryProps {
  fullName: string;
  phone: string;
  email: string;
  passengerCount: number;
  checkedItems: CartItem[];
  checkedSubTotal: number;
  appliedCoupon: string;
  discount: number;
  pointsDiscount: number;
  effectiveRedeemPoints: number;
  finalTotal: number;
}

export function CompactOrderSummary({
  fullName,
  phone,
  email,
  passengerCount,
  checkedItems,
  checkedSubTotal,
  appliedCoupon,
  discount,
  pointsDiscount,
  effectiveRedeemPoints,
  finalTotal,
}: CompactOrderSummaryProps) {
  return (
    <div className="rounded-[12px] bg-surface-page border border-subtle p-4 space-y-3 text-[13.5px]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-subtle">
        <div>
          <span className="text-ink-muted">Người đặt:</span>{" "}
          <strong className="text-ink">{fullName}</strong> •{" "}
          <span className="tabular-nums">{phone}</span> • <span>{email}</span>
        </div>
        <span className="text-client-primary font-bold tabular-nums">
          {passengerCount} hành khách
        </span>
      </div>

      <div className="space-y-1.5">
        {checkedItems.map((item) => (
          <div
            key={item.cartKey}
            className="flex flex-wrap items-center justify-between gap-2 text-[13px]"
          >
            <span className="font-semibold text-ink">
              {item.name}{" "}
              <span className="text-ink-muted font-normal">
                ({formatDateVN(item.departureDate)} • {item.departureLocation})
              </span>
            </span>
            <span className="text-ink-muted tabular-nums">
              NL: {item.quantityAdult} | TE: {item.quantityChild} | EB:{" "}
              {item.quantityBaby}
              {(item.singleRoomCount || 0) > 0
                ? ` | P.Đơn: ${item.singleRoomCount}`
                : ""}
            </span>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-subtle space-y-1.5 text-[13.5px] tabular-nums">
        {(discount > 0 || pointsDiscount > 0) && (
          <div className="flex items-center justify-between text-ink-muted">
            <span>Tạm tính:</span>
            <span className="font-semibold text-ink">
              {formatCurrencyVND(checkedSubTotal)}
            </span>
          </div>
        )}
        {discount > 0 && (
          <div className="flex items-center justify-between text-ink-muted">
            <span>Giảm giá{appliedCoupon ? ` (${appliedCoupon})` : ""}:</span>
            <span className="font-semibold text-client-accent">
              -{formatCurrencyVND(discount)}
            </span>
          </div>
        )}
        {pointsDiscount > 0 && (
          <div className="flex items-center justify-between text-ink-muted">
            <span>
              Giảm từ điểm thưởng (
              {effectiveRedeemPoints.toLocaleString("vi-VN")} điểm):
            </span>
            <span className="font-semibold text-client-accent">
              -{formatCurrencyVND(pointsDiscount)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between font-bold text-[15px] pt-1">
          <span className="text-ink">Tổng thanh toán:</span>
          <span className="text-[20px] text-client-accent">
            {formatCurrencyVND(finalTotal)}
          </span>
        </div>
      </div>
    </div>
  );
}
