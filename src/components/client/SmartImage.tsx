"use client";

import React, { useEffect, useRef, useState } from "react";
import Image, { type ImageLoader } from "next/image";
import { Compass } from "lucide-react";
import {
  buildCdnImageUrl,
  computeCdnMaxWidth,
  enhanceImageUrl,
  isNextImageOptimizable,
  isSupportedEdgeCdn,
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
 * directly at the origin CDN while clamping requested widths to a HiDPI ceiling derived
 * from `targetWidth` so cards and thumbnails never over-fetch `w=3840` assets.
 */
function getCdnLoader(url: string, targetWidth: number): ImageLoader | undefined {
  if (!isSupportedEdgeCdn(url)) return undefined;
  const maxWidth = computeCdnMaxWidth(targetWidth);
  return ({ src, width, quality }) => buildCdnImageUrl(src, width, quality, maxWidth) ?? src;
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
      <span className="text-[12px] font-bold tracking-wider uppercase opacity-80">VN.TRAVEL</span>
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
  const cdnLoader = getCdnLoader(finalSrc, targetWidth);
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
    return <Image ref={imgRef} {...commonProps} alt={alt} width={width} height={height} />;
  }

  return <Image ref={imgRef} {...commonProps} alt={alt} fill />;
}
