"use client";

import React from "react";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";

interface StickyMobileBookingBarProps {
  discount: number;
  oldAdult: number;
  unitAdult: number;
  activeDepartureDate: Date | string | null | undefined;
  stockAdult: number;
  onJumpToBooking: () => void;
}

export function StickyMobileBookingBar({
  discount,
  oldAdult,
  unitAdult,
  activeDepartureDate,
  stockAdult,
  onJumpToBooking,
}: StickyMobileBookingBarProps) {
  return (
    <div className="lg:hidden bg-white rounded-[14px] p-4 border border-client-border shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
          {discount > 0 && (
            <span className="text-[13px] text-ink-muted line-through tabular-nums">
              {formatCurrencyVND(oldAdult)}
            </span>
          )}
          <span className="text-[20px] font-extrabold text-client-accent tabular-nums">
            {formatCurrencyVND(unitAdult)}
          </span>
          <span className="text-[12px] text-ink-muted">/ khách</span>
        </div>
        <p className="text-[12px] text-ink-muted mt-0.5 tabular-nums">
          Khởi hành:{" "}
          <strong className="text-ink">
            {formatDateVN(activeDepartureDate)}
          </strong>{" "}
          · Còn <strong className="text-client-accent">{stockAdult}</strong> chỗ
          người lớn
        </p>
      </div>
      <button
        type="button"
        onClick={onJumpToBooking}
        className="px-4 min-h-[44px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-bold shadow-sm transition-colors whitespace-nowrap"
      >
        Chọn Vé &amp; Đặt Ngay
      </button>
    </div>
  );
}
