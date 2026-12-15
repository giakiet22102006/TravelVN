"use client";

import React, { useEffect, useRef, useState } from "react";
import Image, { type ImageLoader } from "next/image";
import { Compass } from "lucide-react";
import {
  enhanceImageUrl,
  isNextImageOptimizable,
} from "@/lib/image-quality";

interface SmartImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  targetWidth?: number;
  quality?: number;
  priority?: boolean;
  sizes?: string;
  fill?: boolean;
  width?: number;
  height?: number;
}

/**
 * Custom edge loader for Unsplash/Cloudinary URLs: generates responsive `srcSet` widths
 * directly at the origin CDN so mobile viewports never download 1600px desktop hero assets,
 * while avoiding double-hop `/_next/image` proxying.
 */
function getCdnLoader(url: string): ImageLoader | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "images.unsplash.com") {
      return ({ src, width, quality }) => {
        try {
          const u = new URL(src);
          u.searchParams.set("auto", "format");
          u.searchParams.set("fit", "crop");
          u.searchParams.set("w", String(width));
          u.searchParams.set("q", String(quality ?? 80));
          return u.toString();
        } catch {
          return src;
        }
      };
    }
    if (parsed.hostname === "res.cloudinary.com") {
      return ({ src, width }) => {
        try {
          const u = new URL(src);
          const marker = "/upload/";
          const idx = u.pathname.indexOf(marker);
          if (idx !== -1) {
            const after = u.pathname.slice(idx + marker.length);
            const cleaned = after.replace(
              /^((?:f|q|w|h|c|dpr)_[^/]+,?)+\//,
              ""
            );
            u.pathname =
              u.pathname.slice(0, idx + marker.length) +
              `f_auto,q_auto:good,w_${width}/` +
              cleaned;
            return u.toString();
          }
          return src;
        } catch {
          return src;
        }
      };
    }
  } catch {
    // Relative local paths fall through to Next.js built-in optimizer
  }
  return undefined;
}

function SmartImageFallback({
  alt,
  fill,
  width,
  height,
  className,
}: {
  alt: string;
  fill: boolean;
  width?: number;
  height?: number;
  className: string;
}) {
  const fixedSize = !fill && width && height ? { width, height } : undefined;
  return (
    <div
      role={alt ? "img" : undefined}
      aria-label={alt || undefined}
      aria-hidden={!alt || undefined}
      style={fixedSize}
      className={`${
        fill ? "absolute inset-0" : ""
      } flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-client-soft via-surface-muted to-client-border/60 text-client-primary select-none ${className}`}
    >
      <Compass className="w-6 h-6 opacity-75" />
      <span className="text-[10px] font-bold tracking-wider uppercase opacity-80">
        VN.TRAVEL
      </span>
    </div>
  );
}

/**
 * Wrapper around `next/image` that automatically upgrades Unsplash/Cloudinary URLs for HiDPI
 * clarity while safely handling arbitrary external URLs (`unoptimized` fallback) so Admin-uploaded
 * images from third-party hosts never crash runtime domain allowlists.
 */
export function SmartImage({
  src,
  alt,
  className = "",
  targetWidth = 1000,
  quality = 82,
  priority = false,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  fill = true,
  width,
  height,
}: SmartImageProps) {
  const finalSrc = enhanceImageUrl(src, targetWidth, quality);
  const cdnLoader = getCdnLoader(finalSrc);
  const canOptimize = Boolean(cdnLoader) || isNextImageOptimizable(finalSrc);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setHasError(false);
  }, [finalSrc]);

  // Catch images that already failed during SSR before React attached `onError`
  useEffect(() => {
    if (hasError || !finalSrc) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setHasError(true);
    }
  }, [finalSrc, hasError]);

  if (hasError || !finalSrc) {
    return (
      <SmartImageFallback
        alt={alt}
        fill={fill}
        width={width}
        height={height}
        className={className}
      />
    );
  }

  const commonProps = {
    src: finalSrc,
    alt,
    quality,
    priority,
    fetchPriority: priority ? ("high" as const) : undefined,
    sizes,
    loader: cdnLoader,
    unoptimized: !canOptimize,
    onError: () => setHasError(true),
    className,
  };

  if (!fill && width && height) {
    return (
      <Image
        ref={imgRef}
        {...commonProps}
        alt={alt}
        width={width}
        height={height}
      />
    );
  }

  return <Image ref={imgRef} {...commonProps} alt={alt} fill />;
}
