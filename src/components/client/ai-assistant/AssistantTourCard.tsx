"use client";

import React from "react";
import Link from "next/link";
import { Check, ExternalLink, MapPin, ShoppingCart, Star } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";
import { SmartImage } from "@/components/client/SmartImage";
import type { AssistantTourContext } from "@/lib/ai";

interface AssistantTourCardProps {
  tour: AssistantTourContext;
  isAdded: boolean;
  onClose: () => void;
  onQuickAdd: (tour: AssistantTourContext) => void;
}

export function AssistantTourCard({
  tour: t,
  isAdded,
  onClose,
  onQuickAdd,
}: AssistantTourCardProps) {
  const displayPrice = t.priceNewAdult > 0 ? t.priceNewAdult : t.priceAdult;

  return (
    <div className="p-2.5 rounded-[10px] bg-white border border-border-subtle hover:border-client-border transition-colors shadow-sm">
      <Link
        href={`/tours/${t.slug}`}
        onClick={onClose}
        className="flex items-center gap-2.5 group"
      >
        <div className="relative w-14 h-12 rounded-[6px] overflow-hidden shrink-0 bg-surface-muted">
          <SmartImage
            src={t.avatar}
            alt={t.name}
            targetWidth={200}
            quality={75}
            sizes="64px"
            className="object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold text-ink group-hover:text-client-primary truncate transition-colors">
            {t.name}
          </p>
          <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-client-accent tabular-nums">
              {formatCurrencyVND(displayPrice)}/khách
            </span>
            <span className="text-ink-muted inline-flex items-center gap-0.5 tabular-nums">
              <Star className="w-3 h-3 fill-client-star text-client-star" />
              {(t.reviewCount ?? 0) > 0 ? (t.ratingAvg ?? 5).toFixed(1) : "Mới"}
            </span>
          </div>
          <p className="text-[10px] text-ink-muted truncate inline-flex items-center gap-1 mt-0.5">
            <MapPin className="w-2.5 h-2.5 text-client-primary shrink-0" />
            <span>{t.time}</span>
            {t.nextDepartureLocation && (
              <span>· từ {t.nextDepartureLocation}</span>
            )}
          </p>
        </div>
      </Link>

      {t.quoteSummary && (
        <div className="mt-2 px-2 py-1 rounded-[6px] bg-client-soft border border-client-border text-[11px] font-semibold text-client-primary tabular-nums">
          {t.quoteSummary}
        </div>
      )}

      <div className="mt-2 pt-2 border-t border-border-subtle flex items-center gap-2">
        <button
          type="button"
          onClick={() => onQuickAdd(t)}
          className={`flex-1 h-7 px-2.5 rounded-[7px] text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
            isAdded
              ? "bg-status-success text-white"
              : "bg-client-primary hover:bg-client-primary-hover text-white"
          }`}
        >
          {isAdded ? (
            <>
              <Check className="w-3 h-3" />
              <span>Đã thêm!</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-3 h-3" />
              <span>Đặt tour ngay</span>
            </>
          )}
        </button>

        <Link
          href={`/tours/${t.slug}`}
          onClick={onClose}
          className="h-7 px-2.5 rounded-[7px] text-[11px] font-semibold border bg-white border-border-strong text-ink hover:border-client-primary hover:text-client-primary inline-flex items-center justify-center gap-1 transition-colors"
        >
          <ExternalLink className="w-3 h-3" />
          <span>Xem chi tiết</span>
        </Link>
      </div>
    </div>
  );
}
