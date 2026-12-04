"use client";

import React from "react";
import { BedDouble, Minus, Plus } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";

interface SingleRoomStepperProps {
  surcharge: number;
  singleRoomCount: number;
  singleRoomTotal: number;
  qtyAdult: number;
  onSetSingleRoomCount: React.Dispatch<React.SetStateAction<number>>;
}

export function SingleRoomStepper({
  surcharge,
  singleRoomCount,
  singleRoomTotal,
  qtyAdult,
  onSetSingleRoomCount,
}: SingleRoomStepperProps) {
  if (surcharge <= 0) return null;

  return (
    <div className="pt-2.5 mt-1 border-t border-border-subtle/70 flex flex-wrap items-center justify-between gap-2 text-[13px]">
      <div className="min-w-[120px]">
        <span className="font-medium text-ink inline-flex items-center gap-1.5">
          <BedDouble className="w-4 h-4 text-client-primary" />
          Phụ thu phòng đơn:
        </span>
        <span className="block text-[11px] text-ink-muted tabular-nums">
          +{formatCurrencyVND(surcharge)} / phòng
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 ml-auto shrink-0">
        <div className="flex items-center border border-border-strong rounded-[8px] overflow-hidden shrink-0">
          <button
            type="button"
            aria-label="Giảm số phòng đơn"
            aria-disabled={singleRoomCount <= 0}
            onClick={() =>
              onSetSingleRoomCount((prev) => Math.max(0, prev - 1))
            }
            className={`w-9 h-9 shrink-0 flex items-center justify-center transition-colors ${
              singleRoomCount <= 0
                ? "text-ink-muted opacity-50 cursor-not-allowed bg-surface-page"
                : "hover:bg-surface-muted text-ink"
            }`}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            aria-label="Số lượng phòng đơn"
            className="w-9 h-9 sm:w-10 flex items-center justify-center text-[13px] font-bold text-ink tabular-nums border-x border-border-strong bg-white"
          >
            {singleRoomCount}
          </span>
          <button
            type="button"
            aria-label="Tăng số phòng đơn"
            aria-disabled={singleRoomCount >= qtyAdult}
            onClick={() =>
              onSetSingleRoomCount((prev) => Math.min(qtyAdult, prev + 1))
            }
            className={`w-9 h-9 shrink-0 flex items-center justify-center transition-colors ${
              singleRoomCount >= qtyAdult
                ? "text-ink-muted opacity-40 cursor-not-allowed bg-surface-page"
                : "hover:bg-surface-muted text-ink"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="min-w-[90px] sm:min-w-[104px] text-right font-semibold text-ink tabular-nums shrink-0">
          {singleRoomCount > 0 ? (
            <span className="text-client-accent">
              +{formatCurrencyVND(singleRoomTotal)}
            </span>
          ) : (
            <span className="text-ink-muted">0đ</span>
          )}
        </div>
      </div>
    </div>
  );
}
