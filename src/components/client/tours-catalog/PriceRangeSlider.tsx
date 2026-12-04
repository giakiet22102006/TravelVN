"use client";

import React from "react";
import { formatCurrencyVND } from "@/lib/format";
import { PRICE_PRESETS, SLIDER_MAX, SLIDER_MIN, SLIDER_STEP } from "./types";

interface PriceRangeSliderProps {
  minPrice: number;
  maxPrice: number;
  onChangeMin: (val: number) => void;
  onChangeMax: (val: number) => void;
}

export function PriceRangeSlider({
  minPrice,
  maxPrice,
  onChangeMin,
  onChangeMax,
}: PriceRangeSliderProps) {
  const minPercent =
    ((minPrice - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100;
  const maxPercent =
    ((maxPrice - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-semibold text-ink">Khoảng giá / người</span>
      </div>
      <div className="bg-surface-page border border-border-subtle rounded-[10px] p-3">
        <div className="flex items-center justify-between text-[12px] font-bold text-client-primary tabular-nums mb-2.5">
          <span>{formatCurrencyVND(minPrice)}</span>
          <span>{formatCurrencyVND(maxPrice)}</span>
        </div>

        <div className="relative h-6 flex items-center">
          <div className="w-full h-1.5 rounded-full bg-border-subtle" />
          <div
            className="absolute h-1.5 rounded-full bg-client-primary"
            style={{
              left: `${minPercent}%`,
              width: `${Math.max(0, maxPercent - minPercent)}%`,
            }}
          />
          <input
            type="range"
            aria-label="Giá tối thiểu"
            min={SLIDER_MIN}
            max={SLIDER_MAX}
            step={SLIDER_STEP}
            value={minPrice}
            onChange={(e) => {
              const nextMin = Math.min(
                Number(e.target.value),
                maxPrice - SLIDER_STEP
              );
              onChangeMin(Math.max(SLIDER_MIN, nextMin));
            }}
            className="pointer-events-none absolute inset-0 w-full appearance-none bg-transparent z-20 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-client-primary [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-client-primary [&::-moz-range-thumb]:cursor-pointer"
          />
          <input
            type="range"
            aria-label="Giá tối đa"
            min={SLIDER_MIN}
            max={SLIDER_MAX}
            step={SLIDER_STEP}
            value={maxPrice}
            onChange={(e) => {
              const nextMax = Math.max(
                Number(e.target.value),
                minPrice + SLIDER_STEP
              );
              onChangeMax(Math.min(SLIDER_MAX, nextMax));
            }}
            className="pointer-events-none absolute inset-0 w-full appearance-none bg-transparent z-30 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-client-primary [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-client-primary [&::-moz-range-thumb]:cursor-pointer"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active = minPrice === preset.min && maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  onChangeMin(preset.min);
                  onChangeMax(preset.max);
                }}
                className={`px-2 py-1 rounded-[6px] text-[11px] font-semibold border transition-colors ${
                  active
                    ? "bg-client-primary border-client-primary text-white"
                    : "bg-white border-border-subtle text-ink hover:border-client-primary hover:text-client-primary"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
