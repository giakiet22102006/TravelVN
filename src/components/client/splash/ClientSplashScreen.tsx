"use client";

import React, { useEffect, useId, useRef } from "react";
import {
  BRAND_MARK_PALETTE,
  BRAND_MARK_PATHS,
  BRAND_MARK_VIEWBOX,
} from "@/components/brand/BrandLogo";
import { SPLASH_BACKDROP_IMAGE, getGivenName } from "@/lib/client-splash";

interface ClientSplashScreenProps {
  /** Signed-in member's full name. */
  fullName: string | null | undefined;
  /** Brand display name from website settings, defaults to VN.TRAVEL. */
  brandName?: string;
  /** True while the Ha Long Bay curtain is lifting upward. */
  isLeaving: boolean;
  /** Dismisses the curtain smoothly (click anywhere, Skip button, or Esc). */
  onLeave: () => void;
}

const JOURNEY_ARC = "M28 38 C98 12, 166 48, 242 26 C276 16, 304 14, 326 20";

/**
 * VN.TRAVEL member entrance curtain backed by a real Ha Long Bay twilight/sunrise
 * photograph and a 3-piece choreographed assembly of the official VN.TRAVEL
 * coastal V & compass star emblem (`BRAND_MARK_PATHS`) + wordmark + route arc.
 *
 * Uses native `<dialog>` + `showModal()` for top-layer rendering, focus containment,
 * and standard `Esc` dismissal without manual focus-trap boilerplate.
 */
export function ClientSplashScreen({
  fullName,
  brandName = "VN.TRAVEL",
  isLeaving,
  onLeave,
}: ClientSplashScreenProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const givenName = getGivenName(fullName);
  const normalizedBrand = (brandName || "VN.TRAVEL").trim().toUpperCase() || "VN.TRAVEL";
  const dotIndex = normalizedBrand.indexOf(".");
  const hasBrandDot = dotIndex > 0 && dotIndex < normalizedBrand.length - 1;
  const brandPrefix = hasBrandDot ? normalizedBrand.slice(0, dotIndex) : normalizedBrand;
  const brandSuffix = hasBrandDot ? normalizedBrand.slice(dotIndex + 1) : "";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        // Intercept native Esc close so the curtain lifts smoothly instead of snapping away.
        event.preventDefault();
        onLeave();
      }}
      className="vn-splash-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-white"
    >
      <div
        onClick={onLeave}
        className={`vn-splash-curtain relative h-full w-full cursor-pointer select-none ${
          isLeaving ? "vn-splash-curtain--leaving cursor-default" : ""
        }`}
      >
        {/* Real Ha Long Bay Nature Photography Backdrop (local optimized WebP, zero external hotlink lag) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 isolate overflow-hidden bg-[#0E2433]"
        >
          <img
            src={SPLASH_BACKDROP_IMAGE}
            alt=""
            decoding="sync"
            fetchPriority="high"
            className="vn-splash-photo absolute inset-0 h-full w-full object-cover object-center"
          />

          {/* Cinematic atmospheric veil keeping sunset warmth vivid while guaranteeing high text contrast */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(9_22_34/0.56)_0%,rgb(12_27_40/0.24)_38%,rgb(12_27_40/0.22)_66%,rgb(8_20_30/0.68)_100%)]" />

          {/* Soft center vignette behind assembled logo & copy */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_56%_46%_at_50%_40%,rgb(8_22_34/0.46),transparent_72%)]" />
        </div>

        {/* Rolling ocean wave trailing edge attached below the curtain as it lifts */}
        <svg
          viewBox="0 0 1600 84"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-[calc(100%-1px)] left-0 h-20 w-full"
        >
          <path
            fill="#0A1B29"
            d="M0 0H1600V24C1470 62 1350 74 1210 44C1070 14 960 68 810 58C660 48 560 14 420 46C280 78 140 60 0 28Z"
          />
        </svg>

        {/* Visible Skip control with autofocus for keyboard accessibility */}
        <button
          type="button"
          autoFocus
          onClick={(event) => {
            event.stopPropagation();
            onLeave();
          }}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 min-h-[44px] min-w-[44px] cursor-pointer rounded-[11px] border border-white/35 bg-[#0C2131]/55 px-4 text-[13.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-[#0C2131]/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-sun"
        >
          Bỏ qua
        </button>

        {/* Center Official VN.TRAVEL Brand Assembly Showcase */}
        <div
          className={`vn-splash-content relative z-10 grid h-full -translate-y-[5vh] content-center justify-items-center px-6 text-center ${
            isLeaving ? "vn-splash-content--leaving" : ""
          }`}
        >
          {/* Official VN.TRAVEL Emblem — 3-piece choreographed sculpted V + compass star assembly */}
          <div className="vn-splash-emblem-wrap relative mb-5">
            {/* Warm golden halo blooming once assembly completes */}
            <span
              aria-hidden="true"
              className="vn-splash-halo absolute inset-[-46%] rounded-full bg-[radial-gradient(closest-side,rgb(244_199_98/0.46),rgb(186_75_45/0.16)_52%,transparent)]"
            />
            {/* Crisp lock-in pulse ring firing at the moment all 3 pieces snap together */}
            <span
              aria-hidden="true"
              className="vn-splash-lock-ring pointer-events-none absolute inset-[-5px] rounded-[31px] border-2 border-[#F4C762]/90 opacity-0"
            />

            <div className="vn-splash-emblem-box relative flex h-[min(6.4rem,22vw)] w-[min(9rem,32vw)] items-center justify-center overflow-hidden rounded-[26px] border border-white/85 bg-[#FFFDF8]/95 px-4 py-3 shadow-[0_24px_60px_rgb(5_15_24/0.55),0_0_0_1px_rgb(244_199_98/0.32)] backdrop-blur-md">
              <svg
                viewBox={BRAND_MARK_VIEWBOX}
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="h-auto w-full overflow-visible"
              >
                {/* Piece 1: Left sweeping coastal-teal wing gliding into place (exact 3B brand color) */}
                <path
                  d={BRAND_MARK_PATHS.leftWing}
                  fill={BRAND_MARK_PALETTE.light.leftWing}
                  className="vn-splash-piece-left-wing"
                />

                {/* Piece 2: Right terracotta journey wing interlocking at the V apex */}
                <path
                  d={BRAND_MARK_PATHS.rightWing}
                  fill={BRAND_MARK_PALETTE.light.rightWing}
                  className="vn-splash-piece-right-wing"
                />

                {/* Piece 3: 4-point dawn compass star spinning cleanly into the V valley */}
                <path
                  d={BRAND_MARK_PATHS.compassStar}
                  fill={BRAND_MARK_PALETTE.light.compassStar}
                  className="vn-splash-piece-compass-star"
                />
              </svg>
            </div>
          </div>

          {/* Official Wordmark — Assembles from left & right around the signature golden dot */}
          <h1
            id={headingId}
            aria-label={normalizedBrand}
            className="font-lexend-deca inline-flex items-baseline py-1 text-[clamp(2.4rem,8.5vw,4.35rem)] tracking-[0.02em] leading-[1.08] text-white drop-shadow-[0_6px_22px_rgb(6_18_28/0.62)]"
          >
            {hasBrandDot ? (
              <>
                <span aria-hidden="true" className="vn-splash-word-left inline-block font-extrabold">
                  {brandPrefix}
                </span>
                <span
                  aria-hidden="true"
                  className="vn-splash-word-dot inline-block font-extrabold text-[#F4C762]"
                >
                  .
                </span>
                <span
                  aria-hidden="true"
                  className="vn-splash-word-right inline-block font-semibold tracking-[0.05em]"
                >
                  {brandSuffix}
                </span>
              </>
            ) : (
              <span aria-hidden="true" className="vn-splash-rise inline-block font-extrabold">
                {normalizedBrand}
              </span>
            )}
          </h1>

          <p
            className="vn-splash-rise mt-1 text-[clamp(0.96rem,2.3vw,1.14rem)] font-medium text-[#F2F8FA] drop-shadow-[0_3px_14px_rgb(6_18_28/0.65)]"
            style={{ animationDelay: "1000ms" }}
          >
            Hành trình Việt Nam, trọn vẹn từng khoảnh khắc
          </p>

          <p
            className="vn-splash-rise mt-3.5 text-[15px] sm:text-[16px] font-semibold text-[#FFEBB8] drop-shadow-[0_3px_14px_rgb(6_18_28/0.7)]"
            style={{ animationDelay: "1120ms" }}
          >
            Chào {givenName}, đang mở hành trình của bạn
          </p>

          {/* Multi-Stop Journey Route Line drawing smoothly underneath */}
          <svg
            viewBox="0 0 360 56"
            fill="none"
            aria-hidden="true"
            className="vn-splash-rise mt-2.5 h-12 w-[min(21rem,80vw)] overflow-visible"
            style={{ animationDelay: "1080ms" }}
          >
            {/* Subtle golden glow under-path */}
            <path
              d={JOURNEY_ARC}
              stroke="#F4C762"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.28"
              pathLength={1}
              className="vn-splash-route-stroke"
            />
            {/* Crisp dashed travel trajectory */}
            <path
              d={JOURNEY_ARC}
              stroke="#FFF8E6"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="6 7"
              opacity="0.95"
              className="vn-splash-route-dash"
            />

            {/* Departure origin compass dot */}
            <circle cx="28" cy="38" r="6.5" stroke="#FFF8E6" strokeWidth="1.5" opacity="0.65" />
            <circle cx="28" cy="38" r="3" fill="#FFF8E6" />

            {/* Scenic mid-journey stop dots (Bắc - Trung - Nam) */}
            <circle cx="136" cy="31" r="2.8" fill="#F4C762" className="vn-splash-stop-1" />
            <circle cx="236" cy="27.5" r="2.8" fill="#F4C762" className="vn-splash-stop-2" />

            {/* Destination sunlit pin + 4-point compass star echoing the official VN.TRAVEL emblem */}
            <g className="vn-splash-destination">
              <circle cx="328" cy="20" r="10.5" fill="#F4C762" opacity="0.24" />
              <circle cx="328" cy="20" r="6" stroke="#F4C762" strokeWidth="1.4" opacity="0.85" />
              <path
                d="M328 11.8L329.35 18.65L336.2 20L329.35 21.35L328 28.2L326.65 21.35L319.8 20L326.65 18.65L328 11.8Z"
                fill="#FFFDF6"
              />
            </g>
          </svg>
        </div>
      </div>
    </dialog>
  );
}
