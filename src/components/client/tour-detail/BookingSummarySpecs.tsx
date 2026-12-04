"use client";

import React from "react";
import { Bus, Calendar, Clock, Plane, Star, Ticket } from "lucide-react";
import { SmartImage } from "@/components/client/SmartImage";
import { formatDateVN } from "@/lib/format";
import {
  FALLBACK_IMAGE,
  type LiveRatingStats,
  type TourDetailData,
} from "./types";

interface BookingSummarySpecsProps {
  tour: TourDetailData;
  liveRatingStats: LiveRatingStats;
  activeCode: string;
  activeDepartureDate: Date | string | null | undefined;
  activeReturnDate: Date | string | null;
  activeAirline: string | null;
  activeFlightOut: string | null;
  activeFlightBack: string | null;
}

export function BookingSummarySpecs({
  tour,
  liveRatingStats,
  activeCode,
  activeDepartureDate,
  activeReturnDate,
  activeAirline,
  activeFlightOut,
  activeFlightBack,
}: BookingSummarySpecsProps) {
  return (
    <>
      {/* Tour Mini Card */}
      <div className="flex gap-3 pb-3 border-b border-border-subtle">
        <div className="relative w-[100px] h-[70px] rounded-[8px] overflow-hidden shrink-0 bg-surface-muted">
          <SmartImage
            src={tour.avatar || FALLBACK_IMAGE}
            alt={tour.name}
            targetWidth={240}
            quality={80}
            sizes="100px"
            className="object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[14px] font-bold text-ink line-clamp-2 leading-snug">
            {tour.name}
          </h3>
          <a
            href="#tour-reviews"
            className="mt-1 flex items-center gap-1.5 hover:opacity-80 transition-opacity"
          >
            <div className="flex items-center">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    liveRatingStats.reviewCount > 0 &&
                    i < Math.round(liveRatingStats.ratingAvg)
                      ? "fill-client-star text-client-star"
                      : "text-border-strong"
                  }`}
                />
              ))}
            </div>
            <span className="text-[12px] text-ink-muted font-medium tabular-nums">
              {liveRatingStats.reviewCount > 0
                ? `${liveRatingStats.ratingAvg.toFixed(1)} (${liveRatingStats.reviewCount} lượt đánh giá)`
                : "Chưa có đánh giá"}
            </span>
          </a>
        </div>
      </div>

      {/* Tour Metadata Specs */}
      <div className="py-3 border-b border-border-subtle space-y-2 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-ink-muted inline-flex items-center gap-2">
            <Ticket className="w-4 h-4 text-client-primary" />
            Mã Đợt / Tour:
          </span>
          <span className="font-semibold text-client-primary tabular-nums">
            {activeCode}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-ink-muted inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-client-primary" />
            Thời Gian:
          </span>
          <span className="font-semibold text-ink">
            {tour.time ||
              (tour.durationDays
                ? `${tour.durationDays} ngày`
                : "Đang cập nhật")}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-ink-muted inline-flex items-center gap-2">
            <Bus className="w-4 h-4 text-client-primary" />
            Phương Tiện:
          </span>
          <span className="font-semibold text-ink">
            {tour.vehicle || "Ô tô / Máy bay"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-ink-muted inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-client-primary" />
            Ngày Khởi Hành:
          </span>
          <span className="font-semibold text-ink tabular-nums">
            {formatDateVN(activeDepartureDate)}
            {activeReturnDate ? ` – ${formatDateVN(activeReturnDate)}` : ""}
          </span>
        </div>

        {(activeAirline || activeFlightOut || activeFlightBack) && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted inline-flex items-center gap-2">
              <Plane className="w-4 h-4 text-client-primary" />
              Chuyến Bay:
            </span>
            <span className="font-semibold text-ink text-right tabular-nums">
              {activeAirline || "Hàng không"}
              {(activeFlightOut || activeFlightBack) && (
                <span className="block text-[11.5px] font-medium text-ink-muted">
                  {[activeFlightOut, activeFlightBack]
                    .filter(Boolean)
                    .join(" / ")}
                </span>
              )}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
