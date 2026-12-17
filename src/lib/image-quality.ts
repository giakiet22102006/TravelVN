const DEFAULT_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1000&q=82";

export const MIN_CDN_CLAMP_WIDTH = 200;
export const MAX_CDN_CLAMP_WIDTH = 1920;

/**
 * Computes a HiDPI-safe upper width bound for Next.js custom CDN loaders so
 * `next/image` never requests oversized `w=3840` assets for cards or thumbnails.
 */
export function computeCdnMaxWidth(targetWidth = 1000): number {
  const safeTarget = Number.isFinite(targetWidth) && targetWidth > 0 ? targetWidth : 1000;
  return Math.min(
    MAX_CDN_CLAMP_WIDTH,
    Math.max(MIN_CDN_CLAMP_WIDTH, Math.round(safeTarget * 1.25))
  );
}

export function clampCdnWidth(requestedWidth: number, maxWidth: number): number {
  const safeMax =
    Number.isFinite(maxWidth) && maxWidth > 0 ? Math.round(maxWidth) : MAX_CDN_CLAMP_WIDTH;
  if (!Number.isFinite(requestedWidth) || requestedWidth <= 0) {
    return safeMax;
  }
  return Math.min(Math.round(requestedWidth), safeMax);
}

export function isSupportedEdgeCdn(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === "images.unsplash.com" || hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

/**
 * Builds a responsive CDN image URL for Unsplash or Cloudinary with width clamped
 * to `maxWidth` so Next.js `deviceSizes` (up to 3840px) cannot over-fetch payloads.
 */
export function buildCdnImageUrl(
  src: string,
  requestedWidth: number,
  quality?: number,
  maxWidth = MAX_CDN_CLAMP_WIDTH
): string | null {
  try {
    const u = new URL(src);
    const clampedWidth = clampCdnWidth(requestedWidth, maxWidth);

    if (u.hostname === "images.unsplash.com") {
      u.searchParams.set("auto", "format");
      u.searchParams.set("fit", "crop");
      u.searchParams.set("w", String(clampedWidth));
      u.searchParams.set("q", String(quality ?? 80));
      return u.toString();
    }

    if (u.hostname === "res.cloudinary.com") {
      const marker = "/upload/";
      const idx = u.pathname.indexOf(marker);
      if (idx === -1) return src;

      const after = u.pathname.slice(idx + marker.length);
      const cleaned = after.replace(/^((?:f|q|w|h|c|dpr)_[^/]+,?)+\//, "");
      u.pathname =
        u.pathname.slice(0, idx + marker.length) +
        `f_auto,q_auto:good,w_${clampedWidth}/` +
        cleaned;
      return u.toString();
    }

    return null;
  } catch {
    return null;
  }
}

function enhanceCloudinaryUrl(parsed: URL, targetWidth: number): string {
  const marker = "/upload/";
  const idx = parsed.pathname.indexOf(marker);
  if (idx === -1) return parsed.toString();

  const afterUpload = parsed.pathname.slice(idx + marker.length);
  // Only inject default quality/format flags when no transformation segment exists yet
  const firstSeg = afterUpload.split("/")[0] || "";
  const hasTransforms = firstSeg.includes(",") || /^(w_|h_|q_|f_|c_|dpr_)/.test(firstSeg);
  if (hasTransforms) return parsed.toString();

  parsed.pathname =
    parsed.pathname.slice(0, idx + marker.length) +
    `f_auto,q_auto:good,w_${targetWidth}/` +
    afterUpload;
  return parsed.toString();
}

/**
 * Enhances external CDN image URLs (Unsplash & Cloudinary) so seeded or Admin-pasted URLs
 * load crisp high-DPI WebP/AVIF imagery straight from regional CDN edges without heavy payloads.
 */
export function enhanceImageUrl(
  url: string | null | undefined,
  targetWidth = 1000,
  quality = 82
): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed) return DEFAULT_FALLBACK_IMAGE;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }

  try {
    if (trimmed.startsWith("/")) {
      return trimmed;
    }

    const parsed = new URL(trimmed);

    if (parsed.hostname === "images.unsplash.com") {
      parsed.searchParams.set("auto", "format");
      parsed.searchParams.set("fit", "crop");
      parsed.searchParams.set("w", String(targetWidth));
      parsed.searchParams.set("q", String(quality));
      return parsed.toString();
    }

    if (parsed.hostname === "res.cloudinary.com") {
      return enhanceCloudinaryUrl(parsed, targetWidth);
    }

    return parsed.toString();
  } catch {
    return trimmed;
  }
}

/**
 * External image CDNs (Unsplash, Cloudinary) already perform regional WebP/AVIF resizing at the edge.
 * Restrict `/_next/image` proxying to local same-origin files (`/uploads/...`) to avoid double-hops.
 */
export function isNextImageOptimizable(url: string): boolean {
  if (!url) return false;
  return url.startsWith("/") && !url.startsWith("//");
}
