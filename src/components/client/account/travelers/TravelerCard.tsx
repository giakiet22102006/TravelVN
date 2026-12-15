"use client";

import React from "react";
import { Calendar, CreditCard, Pencil, Trash2 } from "lucide-react";
import type { SavedTravelerItem } from "@/types/ota";
import { formatBirthDateDisplay, GENDER_LABELS, TIER_LABELS } from "./types";

interface TravelerCardProps {
  traveler: SavedTravelerItem;
  onEdit: (traveler: SavedTravelerItem) => void;
  onDelete: (traveler: SavedTravelerItem) => void;
}

export function TravelerCard({
  traveler: t,
  onEdit,
  onDelete,
}: TravelerCardProps) {
  return (
    <div className="bg-white rounded-[16px] border border-subtle p-5 shadow-sm flex flex-col justify-between gap-4">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-[16px] font-bold text-ink break-words">
            {t.fullName}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-client-soft border border-client-border text-client-primary">
              {TIER_LABELS[t.defaultTier]}
            </span>
            {t.relationship && (
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-muted border border-subtle text-ink-muted">
                {t.relationship}
              </span>
            )}
          </div>
        </div>

        <div className="text-[13px] text-ink-muted space-y-1 tabular-nums">
          <p className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-client-primary shrink-0" />
            <span>
              {GENDER_LABELS[t.gender]} • {formatBirthDateDisplay(t.birthDate)}
            </span>
          </p>
          {t.documentNumber && (
            <p className="flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5 text-client-primary shrink-0" />
              <span>CCCD / Hộ chiếu: {t.documentNumber}</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-subtle">
        <button
          type="button"
          aria-label={`Sửa ${t.fullName}`}
          onClick={() => onEdit(t)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-client-border bg-client-soft text-client-primary hover:bg-client-border/40 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>Sửa</span>
        </button>
        <button
          type="button"
          aria-label={`Xóa ${t.fullName}`}
          onClick={() => onDelete(t)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-status-danger-border text-status-danger hover:bg-status-danger-bg text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger/40"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa</span>
        </button>
      </div>
    </div>
  );
}
