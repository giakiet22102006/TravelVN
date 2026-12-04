"use client";

import React from "react";
import { Filter } from "lucide-react";
import type { ClientCategoryFlatItem } from "@/components/client/ClientLayoutShell";
import { FilterActions, FilterFields } from "./FilterFields";
import type { CatalogFilterDraft } from "./types";

interface FilterSidebarProps {
  draft: CatalogFilterDraft;
  categories: ClientCategoryFlatItem[];
  upcomingMonths: Array<{ value: string; label: string }>;
  onUpdateDraft: <K extends keyof CatalogFilterDraft>(
    key: K,
    value: CatalogFilterDraft[K]
  ) => void;
  onToggleTag: (tagCode: string) => void;
  onApply: (e: React.FormEvent) => void;
  onReset: () => void;
}

export function FilterSidebar({
  draft,
  categories,
  upcomingMonths,
  onUpdateDraft,
  onToggleTag,
  onApply,
  onReset,
}: FilterSidebarProps) {
  return (
    <aside className="hidden lg:block lg:col-span-3 bg-white rounded-[12px] border border-border-subtle p-5 shadow-[0_2px_10px_rgba(22,34,41,0.05)] sticky top-[125px]">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-border-subtle">
        <h2 className="text-[18px] font-bold text-ink inline-flex items-center gap-2">
          <span>Bộ Lọc</span>
        </h2>
        <Filter className="w-4 h-4 text-client-primary" />
      </div>
      <form onSubmit={onApply} className="space-y-4">
        <FilterFields
          idPrefix="desktop-filter"
          draft={draft}
          categories={categories}
          upcomingMonths={upcomingMonths}
          onUpdateDraft={onUpdateDraft}
          onToggleTag={onToggleTag}
        />
        <div className="pt-2">
          <FilterActions onReset={onReset} />
        </div>
      </form>
    </aside>
  );
}
