"use client";

import React from "react";
import { Minus, Plus } from "lucide-react";
import type { PassengerTierConfig } from "./types";

interface PassengerStepperRowProps {
  tier: PassengerTierConfig;
  onHint: (hint: string | null) => void;
}

export function PassengerStepperRow({
  tier,
  onHint,
}: PassengerStepperRowProps) {
  const atMin = tier.qty <= tier.minQty;
  const atMax = tier.qty >= tier.stock;

  function handleDecrease() {
    if (atMin) {
      onHint(
        tier.minQty > 0
          ? `Tối thiểu ${tier.minQty} ${tier.name} để đặt tour`
          : null
      );
      return;
    }
    onHint(null);
    tier.setQty(Math.max(tier.minQty, tier.qty - 1));
  }

  function handleIncrease() {
    if (atMax) {
      onHint(`Chỉ còn tối đa ${tier.stock} chỗ cho hạng vé ${tier.name}`);
      return;
    }
    onHint(null);
    tier.setQty(Math.min(tier.stock, tier.qty + 1));
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = Number(e.target.value);
    if (!Number.isFinite(raw)) {
      tier.setQty(tier.minQty);
      return;
    }
    if (raw > tier.stock) {
      onHint(`Chỉ còn tối đa ${tier.stock} chỗ cho hạng vé ${tier.name}`);
      tier.setQty(tier.stock);
      return;
    }
    if (raw < tier.minQty) {
      onHint(`Tối thiểu ${tier.minQty} ${tier.name} để đặt tour`);
      tier.setQty(tier.minQty);
      return;
    }
    onHint(null);
    tier.setQty(Math.floor(raw));
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-[13px]">
      <div className="min-w-[82px]">
        <span className="font-medium text-ink">{tier.label}</span>
        <span className="block sm:inline sm:ml-1.5 text-[11px] text-ink-muted tabular-nums">
          (Còn {tier.stock})
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 ml-auto shrink-0">
        <div className="flex items-center border border-border-strong rounded-[8px] overflow-hidden shrink-0">
          <button
            type="button"
            aria-label={`Giảm số lượng ${tier.name}`}
            aria-disabled={atMin}
            onClick={handleDecrease}
            className={`w-9 h-9 shrink-0 flex items-center justify-center transition-colors ${
              atMin
                ? "text-ink-muted opacity-50 cursor-not-allowed bg-surface-page"
                : "hover:bg-surface-muted text-ink"
            }`}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="number"
            min={tier.minQty}
            max={tier.stock}
            aria-label={`Số lượng ${tier.name}`}
            value={tier.qty}
            onChange={handleInputChange}
            className="w-9 h-9 sm:w-10 sm:h-9 text-center text-[13px] font-bold text-ink tabular-nums border-x border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-client-primary/30"
          />
          <button
            type="button"
            aria-label={`Tăng số lượng ${tier.name}`}
            aria-disabled={atMax}
            onClick={handleIncrease}
            className={`w-9 h-9 shrink-0 flex items-center justify-center transition-colors ${
              atMax
                ? "text-ink-muted opacity-40 cursor-not-allowed bg-surface-page"
                : "hover:bg-surface-muted text-ink"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="min-w-[90px] sm:min-w-[104px] text-right font-semibold text-ink tabular-nums shrink-0">
          {tier.oldPrice > tier.unitPrice && (
            <div className="text-[11px] font-normal text-ink-muted line-through leading-none mb-0.5 tabular-nums">
              {tier.oldPrice.toLocaleString("vi-VN")}đ
            </div>
          )}
          <div>
            {tier.qty} x{" "}
            <span className="text-client-accent">
              {tier.unitPrice.toLocaleString("vi-VN")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
