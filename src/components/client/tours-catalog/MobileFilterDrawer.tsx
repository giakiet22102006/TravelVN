"use client";

import React from "react";
import { X } from "lucide-react";
import type { ClientCategoryFlatItem } from "@/components/client/ClientLayoutShell";
import { FilterActions, FilterFields } from "./FilterFields";
import type { CatalogFilterDraft } from "./types";

interface MobileFilterDrawerProps {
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
  onClose: () => void;
}

export function MobileFilterDrawer({
  draft,
  categories,
  upcomingMonths,
  onUpdateDraft,
  onToggleTag,
  onApply,
  onReset,
  onClose,
}: MobileFilterDrawerProps) {
  return (
    <div className="fixed inset-0 z-50 lg:hidden flex">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <aside className="relative z-10 w-[320px] max-w-[90vw] bg-white h-full flex flex-col shadow-[0_20px_48px_rgba(22,34,41,0.22)]">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-b border-border-subtle">
          <h2 className="text-[18px] font-bold text-ink">Bộ Lọc</h2>
          <button
            type="button"
            aria-label="Đóng bộ lọc"
            onClick={onClose}
            className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="mobile-filter-form"
          onSubmit={onApply}
          className="flex-1 overflow-y-auto px-5 py-4"
        >
          <FilterFields
            idPrefix="mobile-filter"
            draft={draft}
            categories={categories}
            upcomingMonths={upcomingMonths}
            onUpdateDraft={onUpdateDraft}
            onToggleTag={onToggleTag}
          />
        </form>

        <div className="shrink-0 border-t border-border-subtle bg-white px-5 py-3">
          <FilterActions formId="mobile-filter-form" onReset={onReset} />
        </div>
      </aside>
    </div>
  );
}
