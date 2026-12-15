"use client";

import React, { useEffect, useRef, useState } from "react";
import { enhanceImageUrl } from "@/lib/image-quality";

interface SafeAvatarProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  targetWidth?: number;
  quality?: number;
  fallback: React.ReactNode;
  onError?: () => void;
}

/**
 * Shared avatar renderer that prevents three common production failure modes:
 * 1. Blank/whitespace URLs never fall back to a landscape placeholder photo.
 * 2. `referrerPolicy="no-referrer"` stops Google OAuth avatars (`lh3.googleusercontent.com`)
 *    from rejecting requests with 403 under `strict-origin-when-cross-origin`.
 * 3. Mount check (`complete && naturalWidth === 0`) catches images that failed during SSR
 *    before React hydrated and attached `onError`.
 */
export function SafeAvatar({
  src,
  alt,
  className = "",
  targetWidth = 160,
  quality = 88,
  fallback,
  onError,
}: SafeAvatarProps) {
  const trimmed = typeof src === "string" ? src.trim() : "";
  const resolvedSrc = trimmed
    ? enhanceImageUrl(trimmed, targetWidth, quality)
    : "";

  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  useEffect(() => {
    if (!resolvedSrc || failed) return;
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailed(true);
      onErrorRef.current?.();
    }
  }, [resolvedSrc, failed]);

  if (!resolvedSrc || failed) {
    return <>{fallback}</>;
  }

  return (
    <img
      ref={imgRef}
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      decoding="async"
      onError={() => {
        setFailed(true);
        onErrorRef.current?.();
      }}
      className={className}
    />
  );
}
