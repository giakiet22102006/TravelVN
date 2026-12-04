"use client";

import React from "react";
import { SlidersHorizontal } from "lucide-react";
import { SORT_TABS, type CatalogQueryOverrides } from "./types";

interface CatalogToolbarProps {
  urlSort: string;
  urlDeal: boolean;
  loading: boolean;
  toursCount: number;
  total: number;
  onNavigateWithParams: (overrides: CatalogQueryOverrides) => void;
  onOpenMobileFilter: () => void;
}

export function CatalogToolbar({
  urlSort,
  urlDeal,
  loading,
  toursCount,
  total,
  onNavigateWithParams,
  onOpenMobileFilter,
}: CatalogToolbarProps) {
  function handleSortSelect(tabKey: string) {
    if (tabKey === "deal") {
      onNavigateWithParams({ sort: "deal", deal: "true", page: 1 });
      return;
    }
    if (tabKey === "") {
      onNavigateWithParams({ sort: null, deal: null, page: 1 });
      return;
    }
    onNavigateWithParams({
      sort: tabKey,
      deal: urlDeal ? "true" : null,
      page: 1,
    });
  }

  return (
    <div className="bg-white rounded-[12px] border border-border-subtle p-4 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-[0_2px_10px_rgba(22,34,41,0.05)]">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span className="font-semibold text-ink-muted mr-1 whitespace-nowrap">
          Sắp xếp :
        </span>
        {SORT_TABS.map((tab) => {
          const active =
            tab.key === "deal"
              ? urlSort === "deal"
              : tab.key === ""
              ? !urlSort
              : urlSort === tab.key;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => handleSortSelect(tab.key)}
              className={`px-3 py-1.5 min-h-[36px] rounded-[8px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? "bg-client-primary text-white"
                  : "bg-surface-muted text-ink hover:bg-client-soft hover:text-client-primary"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileFilter}
          className="lg:hidden inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          <span>Bộ Lọc</span>
        </button>

        <span className="text-[14px] text-ink-muted whitespace-nowrap shrink-0 tabular-nums">
          Tất cả:{" "}
          <strong className="text-ink font-bold tabular-nums">
            {loading && toursCount === 0 ? "..." : `${total} Tour`}
          </strong>
        </span>
      </div>
    </div>
  );
}
