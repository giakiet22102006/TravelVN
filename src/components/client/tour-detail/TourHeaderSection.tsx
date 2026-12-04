"use client";

import React from "react";
import Link from "next/link";
import { Heart, Hotel, Scale, Star, Tag } from "lucide-react";
import { TOUR_TAG_LABELS } from "@/types/ota";
import type { TourDetailData } from "./types";

interface TourHeaderSectionProps {
  tour: TourDetailData;
  activeHotelStar: number;
  tagsList: string[];
  wishlisted: boolean;
  compared: boolean;
  onToggleWishlist: () => void;
  onToggleCompare: () => void;
}

export function TourHeaderSection({
  tour,
  activeHotelStar,
  tagsList,
  wishlisted,
  compared,
  onToggleWishlist,
  onToggleCompare,
}: TourHeaderSectionProps) {
  return (
    <>
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted mb-3"
      >
        <Link href="/" className="hover:text-client-primary transition-colors">
          Trang chủ
        </Link>
        {tour.category?.parent && (
          <>
            <span>&gt;</span>
            <Link
              href={`/tours?category=${encodeURIComponent(
                tour.category.parent.slug
              )}`}
              className="hover:text-client-primary transition-colors"
            >
              {tour.category.parent.name}
            </Link>
          </>
        )}
        {tour.category && (
          <>
            <span>&gt;</span>
            <Link
              href={`/tours?category=${encodeURIComponent(tour.category.slug)}`}
              className="hover:text-client-primary transition-colors"
            >
              {tour.category.name}
            </Link>
          </>
        )}
        <span>&gt;</span>
        <span className="text-client-primary font-semibold line-clamp-1">
          {tour.name}
        </span>
      </nav>

      {/* Main Tour Heading (H1) & OTA Metadata Badges */}
      <div className="mb-5 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-[22px] sm:text-[26px] font-bold text-ink leading-snug flex-1 min-w-[260px]">
            {tour.name}
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleWishlist}
              aria-pressed={wishlisted}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-[12.5px] font-semibold transition-colors ${
                wishlisted
                  ? "bg-client-accent text-white border-client-accent"
                  : "bg-white text-ink border-border-subtle hover:border-client-accent hover:text-client-accent"
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlisted ? "fill-white" : ""}`} />
              <span>{wishlisted ? "Đã thích" : "Yêu thích"}</span>
            </button>

            <button
              type="button"
              onClick={onToggleCompare}
              aria-pressed={compared}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] border text-[12.5px] font-semibold transition-colors ${
                compared
                  ? "bg-client-primary text-white border-client-primary"
                  : "bg-white text-ink border-border-subtle hover:border-client-primary hover:text-client-primary"
              }`}
            >
              <Scale className="w-4 h-4" />
              <span>{compared ? "Đang so sánh" : "So sánh"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-client-soft text-client-primary border border-client-border font-semibold tabular-nums">
            <Hotel className="w-3.5 h-3.5" />
            <span>Khách sạn {activeHotelStar}★</span>
            <span className="inline-flex items-center ml-0.5">
              {Array.from({ length: activeHotelStar }).map((_, idx) => (
                <Star
                  key={idx}
                  className="w-3 h-3 fill-client-star text-client-star"
                />
              ))}
            </span>
          </span>

          {tagsList.map((code) => (
            <span
              key={code}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-muted text-ink border border-border-subtle font-semibold"
            >
              <Tag className="w-3 h-3 text-client-primary" />
              <span>{TOUR_TAG_LABELS[code] || code}</span>
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
