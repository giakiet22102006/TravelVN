import React from "react";

export type BrandLogoVariant = "light" | "dark" | "mono";
export type BrandLogoSize = "sm" | "md" | "lg";

/** Tight landscape viewBox matching the sculpted V + 4-point compass star emblem. */
export const BRAND_MARK_VIEWBOX = "0 0 64 36";

/**
 * Shared SVG path geometry for the official VN.TRAVEL sculpted coastal V
 * and 4-point dawn compass star emblem (normalized from native Recraft vector).
 * Single source of truth reused by BrandMark, ClientSplashScreen, icon.svg,
 * apple-icon.tsx, and opengraph-image.tsx.
 */
export const BRAND_MARK_PATHS = {
  /** Left sweeping coastal wing forming the primary calligraphic spine of the V */
  leftWing:
    "M9.68 3.4C10.58 3.4 11.47 3.39 12.37 3.4C16.75 3.46 19.95 6.02 21.97 9.75C22.51 10.75 23.07 11.75 23.6 12.75C24.11 13.71 24.64 14.66 25.13 15.62C25.58 16.51 26.07 17.37 26.53 18.24C26.7 18.57 26.86 18.9 27.03 19.22C27.87 20.8 28.7 22.39 29.55 23.96C29.91 24.62 30.25 25.28 30.61 25.93C31.1 26.82 31.61 27.71 32.25 28.5C33.32 29.82 34.58 30.73 36.23 31.17C37.25 31.44 38.72 31.62 39.78 31.55C39.78 31.55 39.85 31.55 39.85 31.55C40 31.54 40.15 31.53 40.31 31.52C40.37 31.52 40.43 31.51 40.5 31.5C40.56 31.5 40.55 31.53 40.5 31.54C40.42 31.56 40.33 31.57 40.25 31.6C39.7 31.78 39.15 31.94 38.59 32.08C37.61 32.34 36.46 32.56 35.45 32.6C34.12 32.66 32.79 32.7 31.46 32.69C31.02 32.68 30.58 32.71 30.13 32.71C29.8 32.71 29.45 32.7 29.11 32.66C26.5 32.39 24.23 30.91 22.64 28.85C22.2 28.27 21.79 27.66 21.44 27.02C20.69 25.64 19.98 24.24 19.23 22.85C18.7 21.88 18.19 20.89 17.67 19.91C17.3 19.21 16.94 18.51 16.56 17.82C15.91 16.66 15.32 15.46 14.68 14.29C14.39 13.76 14.11 13.22 13.82 12.68C13.5 12.11 13.21 11.52 12.9 10.95C12.3 9.85 11.78 8.93 10.98 7.97C10.41 7.29 9.88 6.79 9.2 6.23C8.07 5.3 7.03 4.73 5.68 4.27C5.07 4.05 4.51 3.94 3.88 3.81C3.35 3.71 2.91 3.63 2.39 3.62C2.29 3.61 2.19 3.6 2.1 3.6C2.1 3.6 2.01 3.59 2.01 3.59C2 3.59 2 3.58 2.02 3.58C2.09 3.59 2.17 3.58 2.24 3.57C2.31 3.57 2.38 3.56 2.45 3.56C2.84 3.54 3.24 3.5 3.63 3.49C3.63 3.49 3.73 3.49 3.73 3.49C5.61 3.44 7.48 3.4 9.36 3.4C9.36 3.4 9.68 3.4 9.68 3.4Z",
  /** Right terracotta journey wing interlocking cleanly at the lower V apex */
  rightWing:
    "M32.61 27.6C32.79 26.65 33.4 25.66 33.86 24.82C34.5 23.68 35.14 22.53 35.75 21.37C36.18 20.52 36.65 19.7 37.11 18.86C37.38 18.36 37.66 17.86 37.92 17.36C38.33 16.59 38.76 15.83 39.17 15.06C39.76 13.94 40.36 12.83 40.98 11.72C41.41 10.93 41.83 10.14 42.26 9.36C42.49 8.95 42.74 8.54 43.01 8.15C43.52 7.4 44.36 6.49 45.08 5.93C47.21 4.23 49.13 3.49 51.86 3.46C51.97 3.46 52.08 3.46 52.19 3.46C54.51 3.45 56.83 3.45 59.15 3.46C59.88 3.46 60.61 3.48 61.33 3.52C61.47 3.53 61.6 3.53 61.73 3.53C61.82 3.54 61.91 3.55 62 3.56C59.57 3.73 57.22 4.36 55.22 5.81C53.54 7.02 52.44 8.42 51.47 10.24C51.04 11.05 50.62 11.85 50.18 12.65C49.65 13.63 49.16 14.63 48.62 15.6C48.09 16.54 47.6 17.5 47.09 18.44C46.6 19.35 46.12 20.26 45.63 21.17C44.55 23.17 43.5 25.2 42.39 27.19C42.15 27.63 41.88 28.01 41.55 28.39C40.72 29.33 39.47 30.21 38.26 30.55C36.44 31.05 34.84 30.04 33.6 28.79C33.27 28.45 32.87 27.99 32.61 27.6Z",
  /** Sharp 4-point dawn compass star nestled optically at the center of the V */
  compassStar:
    "M32.02 3.29C32.04 3.35 32.05 3.42 32.06 3.48C32.06 3.48 32.06 3.51 32.06 3.51C32.08 3.65 32.1 3.8 32.11 3.95C32.17 4.63 32.29 5.29 32.36 5.97C32.42 6.55 32.5 7.13 32.55 7.71C32.6 8.24 32.69 8.76 32.76 9.29C32.79 9.48 32.84 9.67 32.95 9.83C33.24 10.27 33.53 10.37 34.03 10.44C34.44 10.5 34.86 10.54 35.28 10.6C36.41 10.76 37.55 10.89 38.68 11.05C38.89 11.08 39.11 11.1 39.32 11.13C39.28 11.14 39.24 11.15 39.21 11.16C39.07 11.19 38.94 11.19 38.8 11.21C37.79 11.35 36.77 11.47 35.76 11.62C35.14 11.71 34.52 11.78 33.9 11.87C33.86 11.88 33.81 11.88 33.76 11.89C33.08 12.01 32.85 12.49 32.76 13.13C32.69 13.67 32.62 14.22 32.55 14.76C32.44 15.65 32.31 16.53 32.21 17.41C32.16 17.89 32.1 18.36 32.04 18.84C32.03 18.9 32.01 18.96 32 19.02C31.98 18.97 31.96 18.92 31.96 18.86C31.96 18.86 31.96 18.84 31.96 18.84C31.94 18.63 31.92 18.43 31.89 18.22C31.82 17.62 31.75 17.01 31.66 16.4C31.57 15.86 31.53 15.32 31.45 14.78C31.38 14.3 31.34 13.81 31.27 13.33C31.24 13.1 31.2 12.8 31.11 12.59C30.82 11.91 30.31 11.85 29.62 11.77C28.78 11.68 27.93 11.56 27.09 11.44C26.33 11.33 25.55 11.27 24.79 11.16C24.72 11.15 24.66 11.14 24.59 11.12C24.64 11.11 24.69 11.09 24.74 11.09C24.74 11.09 24.8 11.08 24.8 11.08C24.88 11.07 24.96 11.07 25.04 11.06C25.43 11.01 25.83 10.97 26.23 10.91C27.44 10.74 28.66 10.6 29.88 10.44C30.05 10.42 30.21 10.39 30.37 10.35C30.96 10.2 31.21 9.66 31.28 9.1C31.3 8.99 31.31 8.88 31.32 8.77C31.4 8.13 31.5 7.48 31.56 6.84C31.63 6.11 31.73 5.39 31.81 4.66C31.85 4.31 31.92 3.97 31.96 3.62C31.96 3.62 31.96 3.6 31.96 3.6C31.98 3.49 32 3.39 32.02 3.29Z",
} as const;

export const BRAND_MARK_PALETTE: Record<
  BrandLogoVariant,
  { leftWing: string; rightWing: string; compassStar: string }
> = {
  light: {
    leftWing: "#133847",
    rightWing: "#BA4B2D",
    compassStar: "#E5A645",
  },
  dark: {
    leftWing: "#FFFFFF",
    rightWing: "#D9603E",
    compassStar: "#F4C762",
  },
  mono: {
    leftWing: "currentColor",
    rightWing: "currentColor",
    compassStar: "currentColor",
  },
};

export interface BrandMarkProps {
  variant?: BrandLogoVariant;
  /** Visual height of the landscape 64x36 emblem in pixels. */
  size?: number;
  className?: string;
}

export function BrandMark({
  variant = "light",
  size = 30,
  className,
}: BrandMarkProps) {
  const colors = BRAND_MARK_PALETTE[variant];
  const width = Math.round(size * (64 / 36));

  return (
    <svg
      width={width}
      height={size}
      viewBox={BRAND_MARK_VIEWBOX}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path d={BRAND_MARK_PATHS.leftWing} fill={colors.leftWing} />
      <path d={BRAND_MARK_PATHS.rightWing} fill={colors.rightWing} />
      <path d={BRAND_MARK_PATHS.compassStar} fill={colors.compassStar} />
    </svg>
  );
}

const SIZE_CONFIG: Record<
  BrandLogoSize,
  { mark: number; titleCls: string; taglineCls: string; gapCls: string }
> = {
  sm: {
    mark: 24,
    titleCls: "text-[17px] leading-none",
    taglineCls: "text-[8px] tracking-[0.26em] mt-[3px]",
    gapCls: "gap-2",
  },
  md: {
    mark: 29,
    titleCls: "text-[20px] sm:text-[21px] leading-none",
    taglineCls: "text-[9px] tracking-[0.28em] mt-[4px]",
    gapCls: "gap-2.5",
  },
  lg: {
    mark: 34,
    titleCls: "text-[23px] leading-none",
    taglineCls: "text-[10px] tracking-[0.3em] mt-[4px]",
    gapCls: "gap-3",
  },
};

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
  websiteName?: string | null;
  showTagline?: boolean;
  className?: string;
}

export function BrandLogo({
  variant = "light",
  size = "md",
  websiteName,
  showTagline = true,
  className = "",
}: BrandLogoProps) {
  const cfg = SIZE_CONFIG[size];
  const label = (websiteName?.trim() || "VN.TRAVEL").toUpperCase();
  const dotIdx = label.indexOf(".");

  const textColor =
    variant === "dark"
      ? "text-white"
      : variant === "mono"
        ? "text-current"
        : "text-[#133847]";

  const dotColor =
    variant === "dark"
      ? "text-[#F4C762]"
      : variant === "mono"
        ? "text-current"
        : "text-[#BA4B2D]";

  const taglineColor =
    variant === "dark"
      ? "text-white/75"
      : variant === "mono"
        ? "text-current opacity-70"
        : "text-[#133847]/70";

  return (
    <span className={`inline-flex items-center ${cfg.gapCls} ${className}`}>
      <BrandMark variant={variant} size={cfg.mark} className="shrink-0" />
      <span className="flex flex-col">
        <span
          className={`tracking-[0.02em] ${cfg.titleCls} ${textColor}`}
        >
          {dotIdx > 0 && dotIdx < label.length - 1 ? (
            <>
              <span className="font-extrabold">{label.slice(0, dotIdx)}</span>
              <span className={`font-extrabold ${dotColor}`}>.</span>
              <span className="font-semibold tracking-[0.05em]">
                {label.slice(dotIdx + 1)}
              </span>
            </>
          ) : (
            <span className="font-extrabold">{label}</span>
          )}
        </span>
        {showTagline && (
          <span className={`font-semibold leading-none ${cfg.taglineCls} ${taglineColor}`}>
            DU LỊCH VIỆT
          </span>
        )}
      </span>
    </span>
  );
}
