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
    <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-client-border shadow-[0_-6px_20px_rgba(22,34,41,0.10)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
          {discount > 0 && (
            <span className="text-[12px] text-ink-muted line-through tabular-nums">
              {formatCurrencyVND(oldAdult)}
            </span>
          )}
          <span className="text-[18px] font-extrabold text-client-accent tabular-nums">
            {formatCurrencyVND(unitAdult)}
          </span>
          <span className="text-[11px] text-ink-muted">/ khách</span>
        </div>
        <p className="text-[11.5px] text-ink-muted mt-0.5 tabular-nums truncate">
          Khởi hành:{" "}
          <strong className="text-ink">
            {formatDateVN(activeDepartureDate)}
          </strong>{" "}
          · Còn <strong className="text-client-accent">{stockAdult}</strong> chỗ
        </p>
      </div>
      <button
        type="button"
        onClick={onJumpToBooking}
        className="px-4 min-h-[44px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-bold shadow-sm transition-colors whitespace-nowrap shrink-0"
      >
        Chọn Vé &amp; Đặt Ngay
      </button>
    </div>
  );
}
