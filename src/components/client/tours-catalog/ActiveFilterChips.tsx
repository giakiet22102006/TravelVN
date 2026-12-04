"use client";

import React from "react";
import { X } from "lucide-react";
import type { CatalogFilterChip } from "./types";

interface ActiveFilterChipsProps {
  chips: CatalogFilterChip[];
  onResetAll: () => void;
}

export function ActiveFilterChips({
  chips,
  onResetAll,
}: ActiveFilterChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-client-soft border border-client-border text-[12px] font-semibold text-client-primary"
        >
          <span>{chip.label}</span>
          <button
            type="button"
            aria-label={`Bỏ lọc ${chip.label}`}
            onClick={chip.onRemove}
            className="w-4 h-4 rounded-full hover:bg-client-primary hover:text-white inline-flex items-center justify-center transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      {chips.length >= 2 && (
        <button
          type="button"
          onClick={onResetAll}
          className="text-[12px] font-semibold text-client-accent hover:text-client-accent-hover hover:underline px-1.5 py-1 transition-colors"
        >
          Xóa tất cả
        </button>
      )}
    </div>
  );
}
