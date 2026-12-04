"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SmartImage } from "@/components/client/SmartImage";
import { FALLBACK_IMAGE } from "./types";

interface TourGalleryLightboxProps {
  tourName: string;
  galleryImages: string[];
  discount: number;
}

export function TourGalleryLightbox({
  tourName,
  galleryImages,
  discount,
}: TourGalleryLightboxProps) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  return (
    <div className="bg-white rounded-[14px] p-3 sm:p-4 border border-border-subtle shadow-sm">
      <div className="relative aspect-[16/10] w-full rounded-[10px] overflow-hidden bg-surface-muted">
        <SmartImage
          src={galleryImages[activeImageIndex] || FALLBACK_IMAGE}
          alt={tourName}
          targetWidth={1200}
          quality={85}
          priority
          sizes="(max-width: 1024px) 100vw, 680px"
          className="object-cover"
        />
        {discount > 0 && (
          <span className="absolute top-3 left-3 bg-client-accent text-white text-[12px] font-bold px-3 py-1 rounded-full shadow tabular-nums">
            Giảm -{discount}%
          </span>
        )}

        {galleryImages.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Ảnh trước"
              onClick={() =>
                setActiveImageIndex((prev) =>
                  prev === 0 ? galleryImages.length - 1 : prev - 1
                )
              }
              className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors shadow"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Ảnh tiếp theo"
              onClick={() =>
                setActiveImageIndex((prev) =>
                  prev === galleryImages.length - 1 ? 0 : prev + 1
                )
              }
              className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors shadow"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {galleryImages.length > 1 && (
        <div className="mt-3 grid grid-cols-4 sm:grid-cols-5 gap-2.5">
          {galleryImages.map((imgUrl, idx) => (
            <button
              key={imgUrl + idx}
              type="button"
              aria-label={`Xem ảnh ${idx + 1}`}
              onClick={() => setActiveImageIndex(idx)}
              className={`relative aspect-[16/10] rounded-[8px] overflow-hidden border-2 transition-[border-color,opacity] ${
                idx === activeImageIndex
                  ? "border-client-primary shadow-sm"
                  : "border-transparent opacity-75 hover:opacity-100"
              }`}
            >
              <SmartImage
                src={imgUrl}
                alt={`${tourName} ${idx + 1}`}
                targetWidth={320}
                quality={80}
                sizes="150px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
