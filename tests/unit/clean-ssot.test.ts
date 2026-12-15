import { afterEach, describe, expect, it } from "vitest";
import { normalizePhone } from "@/lib/phone";
import { sanitizeNextPath, sanitizeRedirectPath } from "@/lib/redirect-path";
import { isValidBearerToken, resolvePublicBaseUrl } from "@/lib/cron-auth";
import {
  parseClampedInt,
  parseNonNegativeInt,
  parseOptionalDate,
  parsePolicyList,
  parseTourTags,
  sanitizePermissions,
} from "@/lib/admin-parsers";
import { validateTourPrices } from "@/lib/tour-pricing";
import {
  normalizeTravelerName,
  parseAndValidateTravelerBody,
  parseOptionalText,
  parseValidatedBirthDate,
  TravelerApiError,
} from "@/lib/travelers";

describe("normalizePhone SSOT (src/lib/phone.ts)", () => {
  it("normalizes +84, +840, 84, 840, leading 0, and whitespace/dash/dot formatting", () => {
    expect(normalizePhone("0912 345 678")).toBe("0912345678");
    expect(normalizePhone("0912-345-678")).toBe("0912345678");
    expect(normalizePhone("0912.345.678")).toBe("0912345678");
    expect(normalizePhone("  +84 912-345.678  ")).toBe("0912345678");
    expect(normalizePhone("+840912345678")).toBe("0912345678");
    expect(normalizePhone("84912345678")).toBe("0912345678");
    expect(normalizePhone("840912345678")).toBe("0912345678");
    expect(normalizePhone("841234567890")).toBe("01234567890");
    // Short numbers starting with 84 should not be mangled into 0-prefixed numbers
    expect(normalizePhone("8412345")).toBe("8412345");
    expect(normalizePhone("   ")).toBe("");
  });
});

describe("Open-redirect guard SSOT (src/lib/redirect-path.ts)", () => {
  it("accepts clean same-origin relative paths with query strings and hashes", () => {
    expect(sanitizeNextPath("/account/orders")).toBe("/account/orders");
    expect(sanitizeNextPath("  /tours/phu-quoc?tab=reviews#top ")).toBe(
      "/tours/phu-quoc?tab=reviews#top"
    );
    expect(sanitizeRedirectPath("/account/profile", "/")).toBe(
      "/account/profile"
    );
  });

  it("blocks open-redirect, protocol-relative, backslash, CRLF, and scheme payloads", () => {
    const unsafePayloads = [
      "",
      "   ",
      null,
      undefined,
      "https://evil.example/phish",
      "http://evil.example",
      "//evil.example/phish",
      "///evil.example/phish",
      "/\\evil.example",
      "\\/evil.example",
      "/path\\with\\backslash",
      "/%5cevil.example",
      "/%5Cevil.example",
      "/account\r\nSet-Cookie: hacked=1",
      "/account\nLocation: https://evil.example",
      "/account%0d%0aSet-Cookie: hacked=1",
      "/account%00null",
      "/account%7fdel",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "account/no-leading-slash",
    ];

    for (const payload of unsafePayloads) {
      expect(sanitizeNextPath(payload)).toBeNull();
      expect(sanitizeRedirectPath(payload, "/account/orders")).toBe(
        "/account/orders"
      );
    }

    // Default fallback is "/"
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
  });
});

describe("Cron bearer auth & public base URL SSOT (src/lib/cron-auth.ts)", () => {
  const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const prevSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    if (prevAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
    if (prevSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = prevSiteUrl;
  });

  it("verifies constant-time Bearer tokens accurately", () => {
    expect(isValidBearerToken("Bearer super-secret-token", "super-secret-token")).toBe(
      true
    );
    expect(isValidBearerToken("Bearer wrong-secret-token", "super-secret-token")).toBe(
      false
    );
    expect(isValidBearerToken("Bearer short", "super-secret-token")).toBe(false);
    expect(isValidBearerToken("Basic super-secret-token", "super-secret-token")).toBe(
      false
    );
    expect(isValidBearerToken("", "super-secret-token")).toBe(false);
    expect(isValidBearerToken("bearer super-secret-token", "super-secret-token")).toBe(
      false
    );
  });

  it("resolves public base URL with priority NEXT_PUBLIC_APP_URL > NEXT_PUBLIC_SITE_URL > default", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.travelvn.vn///";
    process.env.NEXT_PUBLIC_SITE_URL = "https://site.travelvn.vn/";
    expect(resolvePublicBaseUrl()).toBe("https://app.travelvn.vn");

    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(resolvePublicBaseUrl()).toBe("https://site.travelvn.vn");

    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(resolvePublicBaseUrl()).toBe("https://travel-vn-kappa.vercel.app");
  });
});

describe("Admin parsers SSOT (src/lib/admin-parsers.ts)", () => {
  it("parses non-negative integers with fallback", () => {
    expect(parseNonNegativeInt(42.9)).toBe(42);
    expect(parseNonNegativeInt("0")).toBe(0);
    expect(parseNonNegativeInt(-5, 10)).toBe(10);
    expect(parseNonNegativeInt("not-a-number", 7)).toBe(7);
    expect(parseNonNegativeInt(Infinity, 3)).toBe(3);
  });

  it("clamps integers within [min, max] with fallback on non-finite input", () => {
    expect(parseClampedInt(5.8, 1, 5, 4)).toBe(5);
    expect(parseClampedInt(99, 1, 5, 4)).toBe(5);
    expect(parseClampedInt(-10, 1, 5, 4)).toBe(1);
    expect(parseClampedInt("abc", 1, 5, 4)).toBe(4);
  });

  it("parses optional dates and reports labeled errors for invalid strings", () => {
    expect(parseOptionalDate(null, "Ngày bắt đầu")).toBeNull();
    expect(parseOptionalDate(undefined, "Ngày bắt đầu")).toBeNull();
    expect(parseOptionalDate("   ", "Ngày bắt đầu")).toBeNull();

    const valid = parseOptionalDate("2026-07-01T00:00:00.000Z", "Ngày bắt đầu");
    expect(valid).toBeInstanceOf(Date);
    expect((valid as Date).toISOString()).toBe("2026-07-01T00:00:00.000Z");

    expect(parseOptionalDate("not-a-date", "Ngày hết hạn")).toEqual({
      error: "Ngày hết hạn không hợp lệ",
    });
  });

  it("parses and deduplicates tour tags from CSV strings or arrays, capped at 20", () => {
    expect(parseTourTags(" biển , núi, biển ,  ")).toEqual(["biển", "núi"]);
    expect(parseTourTags(["Sapa", " Sapa ", "Hà Giang"])).toEqual([
      "Sapa",
      "Hà Giang",
    ]);
    expect(parseTourTags(null)).toEqual([]);

    const many = Array.from({ length: 25 }, (_, i) => `tag-${i}`);
    expect(parseTourTags(many)).toHaveLength(20);
  });

  it("parses policy lists from arrays only, trimmed and capped at 30", () => {
    expect(parsePolicyList([" Xe đưa đón ", "", "  HDV  "])).toEqual([
      "Xe đưa đón",
      "HDV",
    ]);
    expect(parsePolicyList("not-an-array")).toEqual([]);

    const many = Array.from({ length: 40 }, (_, i) => `item-${i}`);
    expect(parsePolicyList(many)).toHaveLength(30);
  });

  it("sanitizes RBAC permissions against the known whitelist and deduplicates", () => {
    expect(
      sanitizePermissions(["tour_view", "tour_view", "evil_root", 123, "order_edit"])
    ).toEqual(["tour_view", "order_edit"]);
    expect(sanitizePermissions("tour_view")).toEqual([]);
  });
});

describe("Tour pricing & traveler validators SSOT", () => {
  it("validates tour price pairs purely without Prisma", () => {
    expect(
      validateTourPrices({
        priceAdult: 5_000_000,
        priceChild: 3_000_000,
        priceBaby: 1_000_000,
        priceNewAdult: 4_500_000,
        priceNewChild: 2_500_000,
        priceNewBaby: 900_000,
      })
    ).toBeNull();
    expect(
      validateTourPrices({
        priceAdult: 5_000_000,
        priceChild: 3_000_000,
        priceBaby: 1_000_000,
        priceNewAdult: 5_500_000,
        priceNewChild: 2_500_000,
        priceNewBaby: 900_000,
      })
    ).toMatch(/lớn hơn giá gốc/);
  });

  it("validates traveler fields cleanly", () => {
    expect(normalizeTravelerName("  Nguyễn   Văn  An ")).toBe("nguyễn văn an");
    expect(parseOptionalText("  CCCD123 ", "CCCD", 20)).toBe("CCCD123");
    expect(parseOptionalText("   ", "CCCD", 20)).toBeNull();
    expect(() => parseOptionalText(123, "CCCD", 20)).toThrow(TravelerApiError);
    expect(parseValidatedBirthDate("1996-02-29")).toBe("1996-02-29");
    expect(() => parseValidatedBirthDate("2025-02-29")).toThrow(TravelerApiError);

    expect(
      parseAndValidateTravelerBody({
        fullName: "  Lê  Thị  B ",
        gender: "female",
        birthDate: "1995-05-20",
        defaultTier: "adult",
        documentNumber: " 012345678901 ",
        relationship: "Vợ",
      })
    ).toEqual({
      fullName: "Lê Thị B",
      gender: "FEMALE",
      birthDate: "1995-05-20",
      defaultTier: "ADULT",
      documentNumber: "012345678901",
      relationship: "Vợ",
    });
  });
});
