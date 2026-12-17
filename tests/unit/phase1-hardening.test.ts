import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { PaymentMethod, RecordStatus } from "@prisma/client";
import { buildVoucherVerificationUrl, generateQrSvgMarkup } from "@/lib/qr";
import { canManageRolePermissions, hasAllPermissions, type CurrentAdminRecord } from "@/lib/auth";
import { getPaymentWebhookSecret } from "@/lib/payment-webhook";
import {
  ACTIVE_COUPONS,
  calculateCouponDiscount,
  findCouponDefinition,
} from "@/lib/knowledge/coupons";
import { TRAVELVN_POLICIES } from "@/lib/knowledge/policies";
import { parseAndValidateOrderRequest } from "@/lib/orders/order-validation";
import { OrderValidationError } from "@/lib/orders/order-errors";

function createMockAdmin(roleId: string | null, permissions: string[]): CurrentAdminRecord {
  return {
    id: `admin-${roleId || "none"}`,
    fullName: "Test Admin",
    email: "admin@travelvn.test",
    phone: null,
    positionCompany: null,
    avatar: null,
    status: RecordStatus.ACTIVE,
    roleId,
    role: roleId
      ? {
          id: roleId,
          name: roleId,
          permissions,
        }
      : null,
  };
}

function createValidOrderPayload(paymentMethod?: string): Record<string, unknown> {
  return {
    fullName: "Nguyen Van A",
    phone: "0912345678",
    email: "khachhang@example.com",
    agreedTerms: true,
    ...(paymentMethod ? { paymentMethod } : {}),
    items: [
      {
        tourId: "tour-1",
        departureId: "dep-1",
        quantityAdult: 1,
        quantityChild: 0,
        quantityBaby: 0,
      },
    ],
    passengers: [
      {
        fullName: "Nguyen Van A",
        gender: "MALE",
        birthDate: "1995-05-20",
        tier: "ADULT",
      },
    ],
  };
}

describe("e-Voucher ISO/IEC 18004 QR generator (no phone PII)", () => {
  it("builds a clean verification URL without phone query params", () => {
    const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    try {
      process.env.NEXT_PUBLIC_APP_URL = "https://travelvn.example.com///";
      const url = buildVoucherVerificationUrl("OD202601");
      assert.equal(url, "https://travelvn.example.com/orders/OD202601/voucher");
      assert.equal(url.includes("phone="), false);
      assert.equal(url.includes("0912"), false);
    } finally {
      if (prevAppUrl === undefined) {
        delete process.env.NEXT_PUBLIC_APP_URL;
      } else {
        process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
      }
    }
  });

  it("generates real deterministic SVG markup for verification URLs", async () => {
    const urlA = buildVoucherVerificationUrl("OD202601");
    const urlB = buildVoucherVerificationUrl("OD202602");

    const svgA1 = await generateQrSvgMarkup(urlA);
    const svgA2 = await generateQrSvgMarkup(urlA);
    const svgB = await generateQrSvgMarkup(urlB);

    assert.equal(svgA1, svgA2);
    assert.notEqual(svgA1, svgB);
    assert.match(svgA1, /^<svg\b/i);
    assert.match(svgA1, /viewBox="/i);
    assert.match(svgA1, /#162229/i);
    assert.match(svgA1, /#ffffff/i);
    assert.match(svgA1, /<path\b/i);
  });

  it("rejects empty order codes and empty QR payloads", async () => {
    assert.throws(() => buildVoucherVerificationUrl("   "));
    await assert.rejects(() => generateQrSvgMarkup("   "));
  });
});

describe("RBAC privilege escalation guards", () => {
  it("allows SuperAdmin to manage any role including role-admin", () => {
    const superAdmin = createMockAdmin("role-admin", []);
    assert.equal(hasAllPermissions(superAdmin, ["tour_delete", "role_edit"]), true);
    assert.equal(
      canManageRolePermissions(superAdmin, {
        id: "role-admin",
        permissions: ["*"],
      }),
      true
    );
    assert.equal(
      canManageRolePermissions(superAdmin, {
        id: "role-ops",
        permissions: ["order_edit", "setting_edit"],
      }),
      true
    );
  });

  it("blocks non-SuperAdmin from managing roles with permissions they do not own", () => {
    const subAdmin = createMockAdmin("role-hr", [
      "admin_view",
      "admin_create",
      "admin_edit",
      "order_view",
    ]);

    assert.equal(
      canManageRolePermissions(subAdmin, {
        id: "role-viewer",
        permissions: ["admin_view", "order_view"],
      }),
      true
    );
    assert.equal(canManageRolePermissions(subAdmin, null), true);

    // Escalation via unowned permission MUST be blocked
    assert.equal(
      canManageRolePermissions(subAdmin, {
        id: "role-finance",
        permissions: ["order_view", "order_edit"],
      }),
      false
    );

    // Touching role-admin MUST always be blocked even if permissions array is empty
    assert.equal(
      canManageRolePermissions(subAdmin, {
        id: "role-admin",
        permissions: [],
      }),
      false
    );
  });
});

describe("Payment webhook secret fail-closed in production", () => {
  it("requires dedicated PAYMENT_WEBHOOK_SECRET in production and rejects JWT_SECRET fallback", () => {
    const mutableEnv = process.env as Record<string, string | undefined>;
    const prevNodeEnv = mutableEnv.NODE_ENV;
    const prevWebhookSecret = mutableEnv.PAYMENT_WEBHOOK_SECRET;
    const prevJwtSecret = mutableEnv.JWT_SECRET;

    try {
      mutableEnv.NODE_ENV = "production";
      delete mutableEnv.PAYMENT_WEBHOOK_SECRET;
      delete mutableEnv.JWT_SECRET;

      assert.throws(
        () => getPaymentWebhookSecret(),
        /PAYMENT_WEBHOOK_SECRET must be configured in production/
      );

      mutableEnv.JWT_SECRET = "prod-jwt-fallback";
      assert.throws(
        () => getPaymentWebhookSecret(),
        /PAYMENT_WEBHOOK_SECRET must be configured in production/
      );

      mutableEnv.PAYMENT_WEBHOOK_SECRET = "prod-secret-value";
      assert.equal(getPaymentWebhookSecret(), "prod-secret-value");

      mutableEnv.NODE_ENV = "test";
      delete mutableEnv.PAYMENT_WEBHOOK_SECRET;
      assert.equal(getPaymentWebhookSecret(), "prod-jwt-fallback");
    } finally {
      if (prevNodeEnv === undefined) delete mutableEnv.NODE_ENV;
      else mutableEnv.NODE_ENV = prevNodeEnv;

      if (prevWebhookSecret === undefined) {
        delete mutableEnv.PAYMENT_WEBHOOK_SECRET;
      } else {
        mutableEnv.PAYMENT_WEBHOOK_SECRET = prevWebhookSecret;
      }

      if (prevJwtSecret === undefined) delete mutableEnv.JWT_SECRET;
      else mutableEnv.JWT_SECRET = prevJwtSecret;
    }
  });
});

describe("MoMo soft-deprecation & stale coupon removal", () => {
  it("rejects MOMO with 400 OrderValidationError while accepting CASH and BANK_TRANSFER", () => {
    assert.throws(
      () => parseAndValidateOrderRequest(createValidOrderPayload("MOMO")),
      (err: unknown) => {
        assert.ok(err instanceof OrderValidationError);
        assert.equal(err.status, 400);
        assert.equal(
          err.message,
          "Phương thức Ví MoMo hiện tạm ngừng hỗ trợ, vui lòng chọn Chuyển khoản VietQR hoặc Tiền mặt"
        );
        return true;
      }
    );

    assert.throws(
      () => parseAndValidateOrderRequest(createValidOrderPayload("momo")),
      (err: unknown) => err instanceof OrderValidationError && err.status === 400
    );

    const cashOrder = parseAndValidateOrderRequest(createValidOrderPayload("CASH"));
    assert.equal(cashOrder.paymentMethod, PaymentMethod.CASH);

    const bankOrder = parseAndValidateOrderRequest(createValidOrderPayload("BANK_TRANSFER"));
    assert.equal(bankOrder.paymentMethod, PaymentMethod.BANK_TRANSFER);
  });

  it("removes MoMo from AI payment policy knowledge", () => {
    const paymentPolicy = TRAVELVN_POLICIES.find((p) => p.id === "payment");
    assert.ok(paymentPolicy);
    const combinedText = `${paymentPolicy.summary} ${paymentPolicy.rules.join(" ")}`;
    assert.equal(/momo/i.test(combinedText), false);
  });

  it("removes stale coupon TOURMUAHE2024 while keeping active 2026 coupons", () => {
    assert.equal(findCouponDefinition("TOURMUAHE2024"), null);
    assert.equal(
      ACTIVE_COUPONS.some((c) => c.code === "TOURMUAHE2024"),
      false
    );

    const staleRes = calculateCouponDiscount("TOURMUAHE2024", 5_000_000);
    assert.equal(staleRes.valid, false);
    assert.equal(staleRes.discount, 0);

    assert.ok(findCouponDefinition("TOUR2026"));
    assert.ok(findCouponDefinition("GIAM10"));
    assert.ok(findCouponDefinition("THANHVIEN200"));
    assert.ok(findCouponDefinition("VIP500"));
  });
});
