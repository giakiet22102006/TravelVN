"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface CatalogPaginationProps {
  effectivePage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function CatalogPagination({
  effectivePage,
  totalPages,
  onPageChange,
}: CatalogPaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-8 flex items-center justify-center gap-2">
      <button
        type="button"
        aria-label="Trang trước"
        disabled={effectivePage <= 1}
        onClick={() => onPageChange(effectivePage - 1)}
        className="w-9 h-9 rounded-[8px] border border-border-strong bg-white flex items-center justify-center text-ink disabled:opacity-40 hover:border-client-primary hover:text-client-primary transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {Array.from({ length: totalPages }).map((_, idx) => {
        const p = idx + 1;
        return (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`w-9 h-9 rounded-[8px] text-[14px] font-semibold border tabular-nums transition-colors ${
              p === effectivePage
                ? "bg-client-primary border-client-primary text-white"
                : "bg-white border-border-strong text-ink hover:border-client-primary hover:text-client-primary"
            }`}
          >
            {p}
          </button>
        );
      })}

      <button
        type="button"
        aria-label="Trang sau"
        disabled={effectivePage >= totalPages}
        onClick={() => onPageChange(effectivePage + 1)}
        className="w-9 h-9 rounded-[8px] border border-border-strong bg-white flex items-center justify-center text-ink disabled:opacity-40 hover:border-client-primary hover:text-client-primary transition-colors"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
