import { describe, expect, it } from "vitest";
import {
  buildCdnImageUrl,
  clampCdnWidth,
  computeCdnMaxWidth,
  isSupportedEdgeCdn,
  MAX_CDN_CLAMP_WIDTH,
  MIN_CDN_CLAMP_WIDTH,
} from "@/lib/image-quality";

describe("SmartImage CDN width clamping (AUD-3)", () => {
  it("computes bounded HiDPI maxWidth from targetWidth and caps at 1920", () => {
    expect(computeCdnMaxWidth(160)).toBe(MIN_CDN_CLAMP_WIDTH);
    expect(computeCdnMaxWidth(200)).toBe(250);
    expect(computeCdnMaxWidth(640)).toBe(800);
    expect(computeCdnMaxWidth(1280)).toBe(1600);
    expect(computeCdnMaxWidth(1600)).toBe(MAX_CDN_CLAMP_WIDTH);
    expect(computeCdnMaxWidth(3840)).toBe(MAX_CDN_CLAMP_WIDTH);
    expect(computeCdnMaxWidth(Number.NaN)).toBe(1250);
    expect(computeCdnMaxWidth(-100)).toBe(1250);
  });

  it("clamps requested widths above maxWidth while keeping smaller widths intact", () => {
    expect(clampCdnWidth(384, 800)).toBe(384);
    expect(clampCdnWidth(750, 800)).toBe(750);
    expect(clampCdnWidth(3840, 800)).toBe(800);
    expect(clampCdnWidth(3840, 250)).toBe(250);
    expect(clampCdnWidth(0, 800)).toBe(800);
  });

  it("prevents Unsplash card and thumbnail loaders from requesting w=3840", () => {
    const base =
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=90";

    const cardMax = computeCdnMaxWidth(640);
    const cardUrl = buildCdnImageUrl(base, 3840, 72, cardMax);
    expect(cardUrl).not.toBeNull();
    const parsedCard = new URL(cardUrl!);
    expect(parsedCard.searchParams.get("w")).toBe("800");
    expect(parsedCard.searchParams.get("q")).toBe("72");
    expect(parsedCard.searchParams.get("auto")).toBe("format");
    expect(parsedCard.searchParams.get("fit")).toBe("crop");

    const thumbMax = computeCdnMaxWidth(200);
    const thumbUrl = buildCdnImageUrl(base, 3840, 80, thumbMax);
    expect(new URL(thumbUrl!).searchParams.get("w")).toBe("250");

    const mobileCardUrl = buildCdnImageUrl(base, 384, 72, cardMax);
    expect(new URL(mobileCardUrl!).searchParams.get("w")).toBe("384");
  });

  it("clamps Cloudinary loader widths and replaces existing transforms cleanly", () => {
    const cloudUrl =
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_1200/v1700000000/tour.jpg";
    const clamped = buildCdnImageUrl(cloudUrl, 3840, 80, computeCdnMaxWidth(640));
    expect(clamped).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_800/v1700000000/tour.jpg"
    );

    const noUploadPath = "https://res.cloudinary.com/demo/image/fetch/tour.jpg";
    expect(buildCdnImageUrl(noUploadPath, 3840, 80, 800)).toBe(noUploadPath);
  });

  it("returns null / false for local and non-CDN hosts", () => {
    expect(isSupportedEdgeCdn("/images/hero-bg.jpg")).toBe(false);
    expect(isSupportedEdgeCdn("https://example.com/photo.jpg")).toBe(false);
    expect(isSupportedEdgeCdn("https://images.unsplash.com/photo-1")).toBe(true);
    expect(isSupportedEdgeCdn("https://res.cloudinary.com/demo/image/upload/a.jpg")).toBe(true);
    expect(buildCdnImageUrl("/images/hero-bg.jpg", 3840, 80, 800)).toBeNull();
    expect(buildCdnImageUrl("https://example.com/photo.jpg", 3840, 80, 800)).toBeNull();
  });
});
