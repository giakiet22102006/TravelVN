"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import type { ClientCategoryFlatItem } from "@/components/client/ClientLayoutShell";
import { DatePickerInput } from "@/components/client/DatePickerInput";
import { TOUR_TAG_LABELS } from "@/types/ota";
import { PriceRangeSlider } from "./PriceRangeSlider";
import {
  DEPARTURE_LOCATIONS,
  DURATION_OPTIONS,
  FACET_TAGS,
  HOTEL_STAR_OPTIONS,
  VEHICLE_OPTIONS,
  type CatalogFilterDraft,
} from "./types";

interface FilterFieldsProps {
  idPrefix: string;
  draft: CatalogFilterDraft;
  categories: ClientCategoryFlatItem[];
  upcomingMonths: Array<{ value: string; label: string }>;
  onUpdateDraft: <K extends keyof CatalogFilterDraft>(
    key: K,
    value: CatalogFilterDraft[K]
  ) => void;
  onToggleTag: (tagCode: string) => void;
}

export function FilterFields({
  idPrefix,
  draft,
  categories,
  upcomingMonths,
  onUpdateDraft,
  onToggleTag,
}: FilterFieldsProps) {
  return (
    <div className="space-y-4 text-[13px]">
      <div>
        <label
          htmlFor={`${idPrefix}-category`}
          className="block font-semibold text-ink mb-1.5"
        >
          Danh mục tour
        </label>
        <select
          id={`${idPrefix}-category`}
          value={draft.category}
          onChange={(e) => onUpdateDraft("category", e.target.value)}
          className="w-full h-[40px] px-3 rounded-[8px] border border-border-strong bg-white text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
        >
          <option value="">-- Tất cả danh mục --</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {(c.depth ?? 0) > 0 ? `— ${c.name}` : c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-departure-location`}
          className="block font-semibold text-ink mb-1.5"
        >
          Điểm đi
        </label>
        <select
          id={`${idPrefix}-departure-location`}
          value={draft.departureLocation}
          onChange={(e) => onUpdateDraft("departureLocation", e.target.value)}
          className="w-full h-[40px] px-3 rounded-[8px] border border-border-strong bg-white text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
        >
          <option value="">-- Chọn điểm đi --</option>
          {DEPARTURE_LOCATIONS.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-destination`}
          className="block font-semibold text-ink mb-1.5"
        >
          Điểm đến
        </label>
        <input
          id={`${idPrefix}-destination`}
          type="text"
          value={draft.destination}
          onChange={(e) => onUpdateDraft("destination", e.target.value)}
          placeholder="-- Nhập điểm đến --"
          className="w-full h-[40px] px-3 rounded-[8px] border border-border-strong bg-white text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-departure-month`}
          className="block font-semibold text-ink mb-1.5"
        >
          Tháng khởi hành
        </label>
        <select
          id={`${idPrefix}-departure-month`}
          value={draft.departureMonth}
          onChange={(e) => onUpdateDraft("departureMonth", e.target.value)}
          className="w-full h-[40px] px-3 rounded-[8px] border border-border-strong bg-white text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
        >
          <option value="">-- Tất cả các tháng --</option>
          {upcomingMonths.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-departure-date`}
          className="block font-semibold text-ink mb-1.5"
        >
          Từ ngày khởi hành
        </label>
        <DatePickerInput
          variant="compact"
          inputId={`${idPrefix}-departure-date`}
          value={draft.departureDate}
          onChange={(val) => onUpdateDraft("departureDate", val)}
        />
      </div>

      <PriceRangeSlider
        minPrice={draft.minPrice}
        maxPrice={draft.maxPrice}
        onChangeMin={(val) => onUpdateDraft("minPrice", val)}
        onChangeMax={(val) => onUpdateDraft("maxPrice", val)}
      />

      {/* Thời lượng */}
      <div>
        <span className="block font-semibold text-ink mb-1.5">Thời lượng</span>
        <div className="grid grid-cols-2 gap-1.5">
          {DURATION_OPTIONS.map((opt) => {
            const active = draft.durationBucket === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onUpdateDraft("durationBucket", opt.value)}
                className={`h-[34px] px-2 rounded-[7px] text-[12px] font-medium border transition-colors ${
                  active
                    ? "bg-client-primary border-client-primary text-white"
                    : "bg-white border-border-subtle text-ink hover:border-client-primary"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Phương tiện */}
      <div>
        <span className="block font-semibold text-ink mb-1.5">Phương tiện</span>
        <div className="grid grid-cols-2 gap-1.5">
          {VEHICLE_OPTIONS.map((opt) => {
            const active = draft.vehicle === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onUpdateDraft("vehicle", opt.value)}
                className={`h-[34px] px-2 rounded-[7px] text-[12px] font-medium border transition-colors ${
                  active
                    ? "bg-client-primary border-client-primary text-white"
                    : "bg-white border-border-subtle text-ink hover:border-client-primary"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tiêu chuẩn khách sạn */}
      <div>
        <span className="block font-semibold text-ink mb-1.5">
          Tiêu chuẩn khách sạn
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {HOTEL_STAR_OPTIONS.map((opt) => {
            const active = draft.hotelStar === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onUpdateDraft("hotelStar", opt.value)}
                className={`h-[34px] px-2 rounded-[7px] text-[12px] font-medium border transition-colors ${
                  active
                    ? "bg-client-primary border-client-primary text-white"
                    : "bg-white border-border-subtle text-ink hover:border-client-primary"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tiện ích & Cam kết */}
      <div>
        <span className="block font-semibold text-ink mb-1.5">
          Tiện ích &amp; Cam kết
        </span>
        <div className="flex flex-wrap gap-1.5">
          {FACET_TAGS.map((tagCode) => {
            const active = draft.selectedTags.includes(tagCode);
            return (
              <button
                key={tagCode}
                type="button"
                onClick={() => onToggleTag(tagCode)}
                className={`px-2.5 py-1.5 rounded-[7px] text-[12px] font-medium border transition-colors ${
                  active
                    ? "bg-client-soft border-client-primary text-client-primary font-semibold"
                    : "bg-white border-border-subtle text-ink hover:border-client-primary"
                }`}
              >
                {TOUR_TAG_LABELS[tagCode]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Số lượng hành khách */}
      <div>
        <label className="block font-semibold text-ink mb-2">
          Số Lượng Hành Khách
        </label>
        <div className="space-y-2.5 bg-surface-page p-3 rounded-[8px] border border-border-subtle">
          {(
            [
              { label: "Người lớn:", key: "adult", value: draft.adult },
              { label: "Trẻ em:", key: "child", value: draft.child },
              { label: "Em bé:", key: "baby", value: draft.baby },
            ] as const
          ).map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-2"
            >
              <span className="text-ink-muted font-medium">{row.label}</span>
              <input
                type="number"
                min={0}
                aria-label={row.label}
                value={row.value}
                onChange={(e) =>
                  onUpdateDraft(
                    row.key,
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className="w-[74px] h-[34px] px-2 rounded-[6px] border border-border-strong bg-white text-center font-semibold text-ink tabular-nums focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
              />
            </div>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
        <input
          type="checkbox"
          checked={draft.dealOnly}
          onChange={(e) => onUpdateDraft("dealOnly", e.target.checked)}
          className="w-4 h-4 accent-client-primary rounded"
        />
        <span className="font-semibold text-ink">
          Chỉ xem tour đang giảm giá
        </span>
      </label>
    </div>
  );
}

interface FilterActionsProps {
  formId?: string;
  onReset: () => void;
}

export function FilterActions({ formId, onReset }: FilterActionsProps) {
  return (
    <div className="space-y-2">
      <button
        type="submit"
        form={formId}
        className="w-full h-[42px] rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white font-semibold text-[14px] transition-colors"
      >
        Áp Dụng
      </button>
      <button
        type="button"
        onClick={onReset}
        className="w-full h-[38px] rounded-[8px] border border-border-strong hover:border-client-primary text-ink-muted hover:text-client-primary font-medium text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Đặt lại bộ lọc</span>
      </button>
    </div>
  );
}
