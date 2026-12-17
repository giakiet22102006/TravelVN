import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  CouponDiscountType,
  OrderStatus,
  PaymentStatus,
  RecordStatus,
  RefundStatus,
  type Prisma,
  type Tour,
} from "@prisma/client";

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  getPaymentWebhookSecret,
  isPaymentSandboxEnabled,
  processSignedPaymentWebhook,
  reconcileRedeemedPointsOnReopenTx,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@/lib/payment-webhook";
import { upsertWebhookLog } from "@/lib/payment-webhook-helpers";
import { reserveAndSnapshotOrderItems } from "@/lib/orders/order-reservation";
import { OrderValidationError } from "@/lib/orders/order-errors";
import { syncTourSummaryFromDepartures } from "@/lib/departure-sync";
import { upsertOAuthUser } from "@/lib/oauth";
import { isEmailDeliveryConfigured, sendOrderConfirmationEmail } from "@/lib/email";
import { reclaimCouponUsageOnReopenTx, validateAndCalculateDbCoupon } from "@/lib/coupons-service";
import {
  awardOrderPointsIfEligibleTx,
  redeemPointsForOrderTx,
  refundRedeemedPointsIfAnyTx,
  revokeEarnedPointsOnRefundTx,
} from "@/lib/loyalty";
import { buildCspHeader } from "@/middleware";
import { GET as getOpenApiSpec } from "@/app/openapi.json/route";
import { parseJsonObject } from "@/lib/request-json";
import { StorageService } from "@/lib/storage";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Shared mock factories
// ---------------------------------------------------------------------------

interface MockOrderRow {
  id: string;
  code: string;
  userId: string | null;
  fullName: string;
  email: string | null;
  phone: string;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  refundStatus: RefundStatus;
  couponCode: string | null;
  pointsRedeemed: number;
  pointsEarned: number;
  deleted: boolean;
  items: Array<{
    tourId: string | null;
    departureId: string | null;
    name: string;
    departureLocation: string;
    departureDate: Date | null;
    quantityAdult: number;
    quantityChild: number;
    quantityBaby: number;
  }>;
}

function makeSampleOrder(overrides: Partial<MockOrderRow> = {}): MockOrderRow {
  return {
    id: "ord-m1-1",
    code: "OD202699",
    userId: "usr-m1-1",
    fullName: "Nguyễn Văn A",
    email: "khachhang@example.com",
    phone: "0912345678",
    total: 5_000_000,
    status: OrderStatus.INITIAL,
    paymentStatus: PaymentStatus.UNPAID,
    refundStatus: RefundStatus.NONE,
    couponCode: null,
    pointsRedeemed: 0,
    pointsEarned: 0,
    deleted: false,
    items: [
      {
        tourId: "tour-1",
        departureId: "dep-1",
        name: "Tour Đà Nẵng 4N3Đ",
        departureLocation: "Hà Nội",
        departureDate: new Date("2027-06-01T00:00:00.000Z"),
        quantityAdult: 1,
        quantityChild: 0,
        quantityBaby: 0,
      },
    ],
    ...overrides,
  };
}

interface WebhookTxHarnessOptions {
  existingLog?: { signatureValid: boolean; outcome: string } | null;
  order?: MockOrderRow | null;
  depStockUpdated?: number;
  tourStockUpdated?: number;
  couponRow?: { id: string; usageLimit: number | null; usedCount: number } | null;
  loyaltyRows?: Array<{ type: string; points: number }>;
  userDeductUpdated?: number;
}

function createWebhookTxHarness(opts: WebhookTxHarnessOptions = {}) {
  const loyaltyLedger: Array<{ type: string; seq?: number; points: number }> = [
    ...(opts.loyaltyRows ?? []),
  ];
  let orderState = opts.order ? { ...opts.order } : null;

  const tx = {
    $executeRaw: vi.fn().mockResolvedValue(1),
    $queryRaw: vi.fn().mockResolvedValue([]),
    paymentWebhookLog: {
      findUnique: vi.fn().mockResolvedValue(opts.existingLog ?? null),
      upsert: vi.fn().mockResolvedValue({}),
    },
    order: {
      findFirst: vi.fn().mockImplementation(async () => orderState),
      findUnique: vi.fn().mockImplementation(async () => orderState),
      update: vi.fn().mockImplementation(async ({ data }: { data: Partial<MockOrderRow> }) => {
        if (orderState) {
          orderState = { ...orderState, ...data };
        }
        return orderState;
      }),
    },
    tourDeparture: {
      updateMany: vi.fn().mockResolvedValue({ count: opts.depStockUpdated ?? 1 }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    tour: {
      updateMany: vi.fn().mockResolvedValue({ count: opts.tourStockUpdated ?? 1 }),
      update: vi.fn().mockResolvedValue({}),
    },
    coupon: {
      findUnique: vi.fn().mockResolvedValue(opts.couponRow ?? null),
      update: vi.fn().mockResolvedValue({}),
    },
    user: {
      updateMany: vi.fn().mockResolvedValue({ count: opts.userDeductUpdated ?? 1 }),
      update: vi.fn().mockResolvedValue({}),
    },
    loyaltyTransaction: {
      findMany: vi
        .fn()
        .mockImplementation(async ({ where }: { where?: { type?: { in?: string[] } } }) => {
          const types = where?.type?.in;
          if (!types) return [...loyaltyLedger];
          return loyaltyLedger.filter((row) => types.includes(row.type));
        }),
      create: vi
        .fn()
        .mockImplementation(
          async ({ data }: { data: { type: string; seq?: number; points: number } }) => {
            loyaltyLedger.push({ type: data.type, seq: data.seq, points: data.points });
            return { id: `lt-${loyaltyLedger.length}`, ...data };
          }
        ),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  };

  return { tx, loyaltyLedger };
}

function makeTourRecord(overrides: Partial<Tour> = {}): Tour {
  return {
    id: "tour-m1-1",
    code: "TOUR00099",
    name: "Tour Hạ Long 3N2Đ",
    slug: "ha-long-3n2d",
    categoryId: "cat-north",
    position: 1,
    status: RecordStatus.ACTIVE,
    avatar: null,
    images: [],
    priceAdult: 3_500_000,
    priceChild: 2_000_000,
    priceBaby: 500_000,
    priceNewAdult: 3_000_000,
    priceNewChild: 1_800_000,
    priceNewBaby: 400_000,
    stockAdult: 10,
    stockChild: 5,
    stockBaby: 5,
    locations: ["Hà Nội"],
    time: "3N2Đ",
    vehicle: "Xe du lịch",
    departureDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    durationDays: 3,
    hotelStar: 4,
    singleRoomSurcharge: 500_000,
    tags: [],
    routeWaypoints: [],
    inclusions: [],
    exclusions: [],
    visaNotes: null,
    pickupPoints: [],
    information: null,
    schedules: [],
    ratingAvg: 4.8,
    reviewCount: 10,
    aiReviewSummary: null,
    deleted: false,
    deletedAt: null,
    createdById: null,
    updatedById: null,
    deletedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeCouponRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "cpn-1",
    code: "SCOPE10",
    title: "Scoped 10%",
    description: "Applies to selected tours only",
    discountType: CouponDiscountType.PERCENT,
    value: 10,
    maxDiscountVND: 2_000_000,
    minOrderVND: 0,
    memberOnly: false,
    minTier: null,
    allowPaidOrderBypass: false,
    applicableCategoryIds: [],
    applicableTourIds: [],
    usageLimit: 10,
    usedCount: 0,
    startsAt: null,
    expiresAt: null,
    active: true,
    deleted: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// 1. P0-6: Payment Webhook Hardening & Coverage Expansion
// ---------------------------------------------------------------------------

describe("P0-6: Payment webhook secret, sandbox gate, signature & full transaction flows", () => {
  it("enforces dedicated PAYMENT_WEBHOOK_SECRET in production and sandbox flag semantics", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "");
    vi.stubEnv("JWT_SECRET", "jwt-must-not-fallback-in-prod");
    vi.stubEnv("ENABLE_PAYMENT_SANDBOX", "false");

    expect(() => getPaymentWebhookSecret()).toThrow(/PAYMENT_WEBHOOK_SECRET/);
    expect(isPaymentSandboxEnabled()).toBe(false);

    vi.stubEnv("ENABLE_PAYMENT_SANDBOX", "true");
    expect(isPaymentSandboxEnabled()).toBe(true);

    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "prod-webhook-secret-123");
    expect(getPaymentWebhookSecret()).toBe("prod-webhook-secret-123");

    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "");
    vi.stubEnv("JWT_SECRET", "dev-jwt-fallback");
    vi.stubEnv("ENABLE_PAYMENT_SANDBOX", "false");
    expect(getPaymentWebhookSecret()).toBe("dev-jwt-fallback");
    expect(isPaymentSandboxEnabled()).toBe(true);

    vi.stubEnv("JWT_SECRET", "");
    expect(getPaymentWebhookSecret()).toBe("dev-payment-webhook-secret");
  });

  it("verifies valid hex and sha256=-prefixed signatures and rejects malformed signatures", () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");
    const raw = JSON.stringify({ eventId: "evt-sig-1", orderCode: "OD1", amount: 1000 });
    const sig = signWebhookPayload(raw);

    expect(verifyWebhookSignature(raw, sig)).toBe(true);
    expect(verifyWebhookSignature(raw, `sha256=${sig}`)).toBe(true);
    expect(verifyWebhookSignature(raw, "not-hex!!!")).toBe(false);
    expect(verifyWebhookSignature(raw, "abc")).toBe(false);
    expect(verifyWebhookSignature(raw, "abcd")).toBe(false);
  });

  it("returns 401 on invalid signature, persists bounded summary only, and enforces IP rate limit bucket", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");
    const createSpy = vi.spyOn(prisma.paymentWebhookLog, "create").mockResolvedValue({} as never);

    const hugeRawBody = JSON.stringify({
      eventId: "evt-bad-sig-1",
      orderCode: "OD999999",
      amount: 1_500_000,
      provider: "CUSTOM_GATEWAY",
      untrustedBlob: "X".repeat(5_000),
    });

    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
    const res = await processSignedPaymentWebhook(hugeRawBody, "deadbeef", { clientIp: ip });

    expect(res.status).toBe(401);
    expect(createSpy).toHaveBeenCalledTimes(1);

    const persistedArg = createSpy.mock.calls[0][0];
    expect(persistedArg.data.signatureValid).toBe(false);
    expect(persistedArg.data.outcome).toBe("INVALID_SIGNATURE");
    expect(persistedArg.data.payload).toMatchObject({
      truncated: true,
      eventId: "evt-bad-sig-1",
      orderCode: "OD999999",
      amount: 1_500_000,
      provider: "CUSTOM_GATEWAY",
      bodyBytes: Buffer.byteLength(hugeRawBody, "utf8"),
    });
    expect(JSON.stringify(persistedArg.data.payload)).not.toContain("untrustedBlob");

    // Exhaust remaining 9 slots in webhook:payment-invalid:<ip> (limit = 10), then 11th must NOT write to DB
    for (let i = 0; i < 9; i++) {
      const attempt = await processSignedPaymentWebhook(hugeRawBody, "deadbeef", { clientIp: ip });
      expect(attempt.status).toBe(401);
    }
    expect(createSpy).toHaveBeenCalledTimes(10);

    const rateLimitedAttempt = await processSignedPaymentWebhook(hugeRawBody, "deadbeef", {
      clientIp: ip,
    });
    expect(rateLimitedAttempt.status).toBe(401);
    expect(createSpy).toHaveBeenCalledTimes(10);
  });

  it("returns 400 for valid signature with malformed JSON, non-object JSON, or missing/invalid fields", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");

    const malformed = "{bad-json";
    const r1 = await processSignedPaymentWebhook(malformed, signWebhookPayload(malformed));
    expect(r1.status).toBe(400);

    const arrayBody = JSON.stringify([{ eventId: "e1" }]);
    const r2 = await processSignedPaymentWebhook(arrayBody, signWebhookPayload(arrayBody));
    expect(r2.status).toBe(400);

    const missingFields = JSON.stringify({ eventId: "e1", orderCode: "", amount: 0 });
    const r3 = await processSignedPaymentWebhook(missingFields, signWebhookPayload(missingFields));
    expect(r3.status).toBe(400);

    const negativeAmount = JSON.stringify({ eventId: "e2", orderCode: "OD1", amount: -100 });
    const r4 = await processSignedPaymentWebhook(
      negativeAmount,
      signWebhookPayload(negativeAmount)
    );
    expect(r4.status).toBe(400);
  });

  it("detects duplicate eventId inside $transaction and handles ORDER_NOT_FOUND, INSUFFICIENT_AMOUNT, ALREADY_PAID", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");

    // 1. Duplicate eventId inside $transaction -> 200 duplicate: true
    const dupHarness = createWebhookTxHarness({
      existingLog: { signatureValid: true, outcome: "PAID_APPROVED" },
    });
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) => fn(dupHarness.tx)) as unknown as typeof prisma.$transaction);

    const rawDup = JSON.stringify({ eventId: "evt-dup-1", orderCode: "OD1", amount: 5_000_000 });
    const dupRes = await processSignedPaymentWebhook(rawDup, signWebhookPayload(rawDup));
    expect(dupRes).toEqual({
      status: 200,
      body: { ok: true, duplicate: true, outcome: "PAID_APPROVED" },
    });
    expect(dupHarness.tx.order.findFirst).not.toHaveBeenCalled();

    // 2. ORDER_NOT_FOUND -> 404
    const notFoundHarness = createWebhookTxHarness({ order: null });
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) => fn(notFoundHarness.tx)) as unknown as typeof prisma.$transaction);

    const raw404 = JSON.stringify({ eventId: "evt-404", orderCode: "OD404", amount: 1_000_000 });
    const notFoundRes = await processSignedPaymentWebhook(raw404, signWebhookPayload(raw404));
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body).toMatchObject({ ok: false, outcome: "ORDER_NOT_FOUND" });

    // 3. INSUFFICIENT_AMOUNT -> 400
    const lowHarness = createWebhookTxHarness({ order: makeSampleOrder({ total: 5_000_000 }) });
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) => fn(lowHarness.tx)) as unknown as typeof prisma.$transaction);

    const rawLow = JSON.stringify({
      eventId: "evt-low",
      orderCode: "OD202699",
      amount: 4_999_999,
    });
    const lowRes = await processSignedPaymentWebhook(rawLow, signWebhookPayload(rawLow));
    expect(lowRes.status).toBe(400);
    expect(lowRes.body).toMatchObject({ ok: false, outcome: "INSUFFICIENT_AMOUNT" });

    // 4. ALREADY_PAID -> 200 duplicate: true
    const paidHarness = createWebhookTxHarness({
      order: makeSampleOrder({ paymentStatus: PaymentStatus.PAID }),
    });
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) => fn(paidHarness.tx)) as unknown as typeof prisma.$transaction);

    const rawPaid = JSON.stringify({
      eventId: "evt-already-paid",
      orderCode: "OD202699",
      amount: 5_000_000,
    });
    const paidRes = await processSignedPaymentWebhook(rawPaid, signWebhookPayload(rawPaid));
    expect(paidRes).toEqual({
      status: 200,
      body: { ok: true, duplicate: true, outcome: "ALREADY_PAID" },
    });
  });

  it("processes PAID_APPROVED: updates order, awards points, revalidates cache, and sends clean voucher email without ?phone=", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://travelvn.example.com");
    vi.stubEnv("RESEND_API_KEY", "re_test_key_123");
    vi.stubEnv("RESEND_FROM_EMAIL", "VN.TRAVEL <noreply@travelvn.example.com>");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "email-1" }), { status: 200 }));

    const harness = createWebhookTxHarness({
      order: makeSampleOrder({
        code: "OD202688",
        phone: "0987654321",
        total: 5_000_000,
      }),
    });
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) => fn(harness.tx)) as unknown as typeof prisma.$transaction);

    const raw = JSON.stringify({
      eventId: "evt-paid-ok",
      orderCode: "OD202688",
      amount: 5_000_000,
    });
    const res = await processSignedPaymentWebhook(raw, signWebhookPayload(raw));

    expect(res).toEqual({
      status: 200,
      body: { ok: true, outcome: "PAID_APPROVED", orderCode: "OD202688" },
    });
    expect(harness.tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrderStatus.APPROVED,
          paymentStatus: PaymentStatus.PAID,
          refundStatus: RefundStatus.NONE,
          paymentRef: "evt-paid-ok",
        }),
      })
    );
    // 5,000,000 VND -> 50 earned points appended as ORDER_EARN
    expect(harness.loyaltyLedger).toContainEqual(
      expect.objectContaining({ type: "ORDER_EARN", seq: 1, points: 50 })
    );
    expect(revalidateTag).toHaveBeenCalledWith("client-tours");

    // Verify confirmation email URL has NO ?phone= PII parameter
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const reqInit = fetchSpy.mock.calls[0][1] as RequestInit;
    const emailPayload = JSON.parse(String(reqInit.body)) as { html: string; to: string[] };
    expect(emailPayload.to).toEqual(["khachhang@example.com"]);
    expect(emailPayload.html).toContain("https://travelvn.example.com/orders/OD202688/voucher");
    expect(emailPayload.html).not.toContain("?phone=");
    expect(emailPayload.html).not.toContain("0987654321");
  });

  it("processes LATE_PAID_REAPPROVED: re-reserves stock, reclaims coupon, appends ORDER_REDEEM_RECLAIM (never deletes), and awards points", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");
    vi.stubEnv("RESEND_API_KEY", "");

    const harness = createWebhookTxHarness({
      order: makeSampleOrder({
        code: "OD202677",
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.UNPAID,
        couponCode: "SUMMER10",
        pointsRedeemed: 50,
        total: 4_000_000,
      }),
      depStockUpdated: 1,
      couponRow: { id: "cpn-summer", usageLimit: 10, usedCount: 4 },
      loyaltyRows: [
        { type: "ORDER_REDEEM", points: -50 },
        { type: "ORDER_REDEEM_REFUND", points: 50 },
      ],
      userDeductUpdated: 1,
    });
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) => fn(harness.tx)) as unknown as typeof prisma.$transaction);

    const raw = JSON.stringify({
      eventId: "evt-late-reapprove",
      orderCode: "OD202677",
      amount: 4_000_000,
    });
    const res = await processSignedPaymentWebhook(raw, signWebhookPayload(raw));

    expect(res).toEqual({
      status: 200,
      body: { ok: true, outcome: "LATE_PAID_REAPPROVED", orderCode: "OD202677" },
    });
    expect(harness.tx.tourDeparture.updateMany).toHaveBeenCalledTimes(1);
    expect(harness.tx.coupon.update).toHaveBeenCalledWith({
      where: { id: "cpn-summer" },
      data: { usedCount: { increment: 1 } },
    });
    expect(harness.tx.loyaltyTransaction.delete).not.toHaveBeenCalled();
    expect(harness.tx.loyaltyTransaction.deleteMany).not.toHaveBeenCalled();
    expect(harness.loyaltyLedger).toContainEqual(
      expect.objectContaining({ type: "ORDER_REDEEM_RECLAIM", seq: 1, points: -50 })
    );
    expect(harness.loyaltyLedger).toContainEqual(
      expect.objectContaining({ type: "ORDER_EARN", seq: 1, points: 40 })
    );
    expect(revalidateTag).toHaveBeenCalledWith("client-tours");
  });

  it("rolls back on LatePaidRollbackError and records CANCELLED + PAID + REFUND_REQUIRED", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");

    // First tx fails stock re-reservation (depStockUpdated: 0) -> throws LatePaidRollbackError
    const firstHarness = createWebhookTxHarness({
      order: makeSampleOrder({
        code: "OD202666",
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.UNPAID,
      }),
      depStockUpdated: 0,
    });
    // Second tx (recordLatePaidRefundRequired) records CANCELLED + PAID + REFUND_REQUIRED
    const secondHarness = createWebhookTxHarness({
      order: makeSampleOrder({
        code: "OD202666",
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.UNPAID,
      }),
    });

    const txSpy = vi
      .spyOn(prisma, "$transaction")
      .mockImplementationOnce((async (fn: (client: unknown) => Promise<unknown>) =>
        fn(firstHarness.tx)) as unknown as typeof prisma.$transaction)
      .mockImplementationOnce((async (fn: (client: unknown) => Promise<unknown>) =>
        fn(secondHarness.tx)) as unknown as typeof prisma.$transaction);

    const raw = JSON.stringify({
      eventId: "evt-late-refund",
      orderCode: "OD202666",
      amount: 5_000_000,
    });
    const res = await processSignedPaymentWebhook(raw, signWebhookPayload(raw));

    expect(txSpy).toHaveBeenCalledTimes(2);
    expect(res).toEqual({
      status: 200,
      body: { ok: true, outcome: "LATE_PAID_REFUND_REQUIRED", orderCode: "OD202666" },
    });
    expect(secondHarness.tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrderStatus.CANCELLED,
          paymentStatus: PaymentStatus.PAID,
          refundStatus: RefundStatus.REFUND_REQUIRED,
          paymentRef: "evt-late-refund",
        }),
      })
    );
    expect(revalidateTag).toHaveBeenCalledWith("client-tours");
  });

  it("rethrows unexpected non-LatePaidRollbackError exceptions from $transaction", async () => {
    vi.stubEnv("PAYMENT_WEBHOOK_SECRET", "test-wh-secret");
    vi.spyOn(prisma, "$transaction").mockRejectedValueOnce(new Error("DB connection lost"));

    const raw = JSON.stringify({ eventId: "evt-err", orderCode: "OD1", amount: 1_000_000 });
    await expect(processSignedPaymentWebhook(raw, signWebhookPayload(raw))).rejects.toThrow(
      "DB connection lost"
    );
  });

  it("refuses to overwrite terminal success outcomes in upsertWebhookLog", async () => {
    const terminalOutcomes = ["PAID_APPROVED", "LATE_PAID_REAPPROVED", "LATE_PAID_REFUND_REQUIRED"];

    for (const outcome of terminalOutcomes) {
      const client = {
        paymentWebhookLog: {
          findUnique: vi.fn().mockResolvedValue({ signatureValid: true, outcome }),
          upsert: vi.fn(),
        },
      } as unknown as Prisma.TransactionClient;

      await upsertWebhookLog(client, {
        provider: "SEPAY_VIETQR",
        eventId: `evt-term-${outcome}`,
        orderCode: "OD1",
        amount: 1_000_000,
        signatureValid: true,
        outcome: "ALREADY_PAID",
        payload: { test: true },
      });

      expect(client.paymentWebhookLog.upsert).not.toHaveBeenCalled();
    }

    // Non-terminal existing row (e.g. previous INVALID_SIGNATURE) IS allowed to be updated
    const nonTerminalClient = {
      paymentWebhookLog: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ signatureValid: false, outcome: "INVALID_SIGNATURE" }),
        upsert: vi.fn().mockResolvedValue({}),
      },
    } as unknown as Prisma.TransactionClient;

    await upsertWebhookLog(nonTerminalClient, {
      provider: "SEPAY_VIETQR",
      eventId: "evt-retry-valid",
      orderCode: "OD1",
      amount: 1_000_000,
      signatureValid: true,
      outcome: "PAID_APPROVED",
      payload: { test: true },
    });

    expect(nonTerminalClient.paymentWebhookLog.upsert).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// 2. P0-2: Order Reservation & Departure Summary Sync
// ---------------------------------------------------------------------------

describe("P0-2: TourDeparture bypass guard, past-date rejection, and sold-out price exclusion", () => {
  const samplePassengers = [
    {
      fullName: "Nguyễn Văn A",
      gender: "MALE" as const,
      birthDate: "1995-05-10",
      tier: "ADULT" as const,
    },
  ];

  it("rejects departureId: null with 400 when tour has an active TourDeparture", async () => {
    const tx = {
      tour: { findFirst: vi.fn().mockResolvedValue(makeTourRecord()) },
      tourDeparture: { findFirst: vi.fn().mockResolvedValue({ id: "dep-active-1" }) },
    } as unknown as Prisma.TransactionClient;

    await expect(
      reserveAndSnapshotOrderItems(
        tx,
        [{ tourId: "tour-m1-1", departureId: null, quantityAdult: 1 }],
        samplePassengers
      )
    ).rejects.toMatchObject({ name: "OrderValidationError", status: 400 });
  });

  it("rejects past departureDate (< UTC start of today) with 400 in both reserveDepartureItem and reserveTourItem", async () => {
    const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    // 1. reserveDepartureItem path (with departureId)
    const depTx = {
      tour: { findFirst: vi.fn().mockResolvedValue(makeTourRecord()) },
      tourDeparture: {
        findFirst: vi.fn().mockResolvedValue({
          id: "dep-past",
          tourId: "tour-m1-1",
          code: "DEP-PAST",
          departureDate: yesterday,
          departureLocation: "Hà Nội",
          stockAdult: 10,
          stockChild: 5,
          stockBaby: 5,
          priceAdult: 3_000_000,
          priceChild: 1_500_000,
          priceBaby: 300_000,
          priceNewAdult: 2_800_000,
          priceNewChild: 1_400_000,
          priceNewBaby: 200_000,
          singleRoomSurcharge: 400_000,
          status: RecordStatus.ACTIVE,
        }),
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      reserveAndSnapshotOrderItems(
        depTx,
        [{ tourId: "tour-m1-1", departureId: "dep-past", quantityAdult: 1 }],
        samplePassengers
      )
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof OrderValidationError && err.status === 400
    );

    // 2. reserveTourItem path (legacy tour without active departures)
    const tourTx = {
      tour: {
        findFirst: vi.fn().mockResolvedValue(makeTourRecord({ departureDate: yesterday })),
      },
      tourDeparture: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as Prisma.TransactionClient;

    await expect(
      reserveAndSnapshotOrderItems(
        tourTx,
        [{ tourId: "tour-m1-1", departureId: null, quantityAdult: 1 }],
        samplePassengers
      )
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof OrderValidationError && err.status === 400
    );
  });

  it("syncTourSummaryFromDepartures excludes sold-out (stockAdult: 0) departure from lowest displayed price while available departures remain", async () => {
    const futureSoon = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const futureLater = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

    const soldOutCheapDep = {
      id: "dep-soldout",
      tourId: "tour-1",
      departureDate: futureSoon,
      departureLocation: "Hà Nội",
      priceAdult: 2_000_000,
      priceChild: 1_000_000,
      priceBaby: 200_000,
      priceNewAdult: 1_500_000,
      priceNewChild: 800_000,
      priceNewBaby: 150_000,
      singleRoomSurcharge: 300_000,
      hotelStar: 3,
      stockAdult: 0,
      stockChild: 0,
      stockBaby: 0,
      status: RecordStatus.ACTIVE,
    };

    const availableDep = {
      id: "dep-avail",
      tourId: "tour-1",
      departureDate: futureLater,
      departureLocation: "Hồ Chí Minh",
      priceAdult: 5_000_000,
      priceChild: 2_500_000,
      priceBaby: 500_000,
      priceNewAdult: 4_500_000,
      priceNewChild: 2_200_000,
      priceNewBaby: 400_000,
      singleRoomSurcharge: 700_000,
      hotelStar: 4,
      stockAdult: 8,
      stockChild: 4,
      stockBaby: 2,
      status: RecordStatus.ACTIVE,
    };

    const updateSpy = vi.fn().mockResolvedValue({});
    const tx = {
      tourDeparture: {
        findMany: vi.fn().mockResolvedValue([soldOutCheapDep, availableDep]),
      },
      tour: { update: updateSpy },
    } as unknown as Prisma.TransactionClient;

    await syncTourSummaryFromDepartures(tx, "tour-1");

    expect(updateSpy).toHaveBeenCalledWith({
      where: { id: "tour-1" },
      data: expect.objectContaining({
        priceAdult: 5_000_000,
        priceNewAdult: 4_500_000,
        departureDate: futureLater,
        stockAdult: 8,
        locations: ["Hà Nội", "Hồ Chí Minh"],
      }),
    });
  });
});

// ---------------------------------------------------------------------------
// 3. P0-3: OAuth Pre-Hijacking & Account-Linking Protection
// ---------------------------------------------------------------------------

describe("P0-3: OAuth emailVerified, providerId conflict, and pre-hijacking revocation", () => {
  function makeExistingUser(overrides: Record<string, unknown> = {}) {
    return {
      id: "usr-oauth-1",
      fullName: "Existing User",
      email: "victim@example.com",
      phone: null,
      address: null,
      avatar: null,
      provider: "CREDENTIALS",
      providerId: null,
      status: RecordStatus.ACTIVE,
      password: "hashed-attacker-password",
      tokenVersion: 1,
      loyaltyPoints: 100,
      lifetimePoints: 100,
      deleted: false,
      ...overrides,
    };
  }

  it("rejects emailVerified: false on existing account with 403", async () => {
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) =>
      fn({
        user: {
          findUnique: vi.fn().mockResolvedValue(makeExistingUser()),
        },
      })) as unknown as typeof prisma.$transaction);

    const res = await upsertOAuthUser({
      email: "victim@example.com",
      fullName: "Victim",
      provider: "GOOGLE",
      providerId: "google-sub-1",
      emailVerified: false,
    });

    expect(res.status).toBe(403);
    expect(res.user).toBeUndefined();
  });

  it("rejects mismatched providerId with 409", async () => {
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) =>
      fn({
        user: {
          findUnique: vi
            .fn()
            .mockResolvedValue(
              makeExistingUser({ provider: "GOOGLE", providerId: "google-sub-original" })
            ),
        },
      })) as unknown as typeof prisma.$transaction);

    const res = await upsertOAuthUser({
      email: "victim@example.com",
      fullName: "Victim",
      provider: "GOOGLE",
      providerId: "google-sub-different",
      emailVerified: true,
    });

    expect(res.status).toBe(409);
  });

  it("wipes password, switches provider to GOOGLE, and increments tokenVersion BEFORE claiming verified email orders on unlinked credential accounts", async () => {
    const callOrder: string[] = [];
    const existing = makeExistingUser({ password: "hashed-pwd", providerId: null });

    const updateSpy = vi.fn().mockImplementation(async () => {
      callOrder.push("user.update");
      return { id: existing.id };
    });
    const orderFindManySpy = vi.fn().mockImplementation(async () => {
      callOrder.push("order.findMany");
      return [];
    });

    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) =>
      fn({
        user: {
          findUnique: vi.fn().mockResolvedValue(existing),
          update: updateSpy,
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            ...existing,
            provider: "GOOGLE",
            providerId: "google-sub-real",
            password: null,
            tokenVersion: 2,
          }),
        },
        order: {
          findMany: orderFindManySpy,
        },
      })) as unknown as typeof prisma.$transaction);

    const res = await upsertOAuthUser({
      email: "victim@example.com",
      fullName: "Real Victim",
      provider: "GOOGLE",
      providerId: "google-sub-real",
      emailVerified: true,
    });

    expect(res.error).toBeUndefined();
    expect(res.tokenVersion).toBe(2);
    expect(res.passwordHash).toBeNull();
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: existing.id },
        data: expect.objectContaining({
          provider: "GOOGLE",
          providerId: "google-sub-real",
          password: null,
          tokenVersion: { increment: 1 },
        }),
      })
    );
    expect(callOrder).toEqual(["user.update", "order.findMany"]);
  });

  it("preserves password and does not bump tokenVersion for an already-linked Google user", async () => {
    const existing = makeExistingUser({
      provider: "GOOGLE",
      providerId: "google-sub-same",
      password: "user-set-backup-password",
      tokenVersion: 3,
    });
    const updateSpy = vi.fn().mockResolvedValue({ id: existing.id });

    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (
      fn: (client: unknown) => Promise<unknown>
    ) =>
      fn({
        user: {
          findUnique: vi.fn().mockResolvedValue(existing),
          update: updateSpy,
          findUniqueOrThrow: vi.fn().mockResolvedValue(existing),
        },
        order: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      })) as unknown as typeof prisma.$transaction);

    const res = await upsertOAuthUser({
      email: "victim@example.com",
      fullName: "Existing User",
      provider: "GOOGLE",
      providerId: "google-sub-same",
      emailVerified: true,
    });

    expect(res.error).toBeUndefined();
    expect(res.passwordHash).toBe("user-set-backup-password");
    expect(res.tokenVersion).toBe(3);

    const updateData = updateSpy.mock.calls[0][0].data as Record<string, unknown>;
    expect(updateData).not.toHaveProperty("password");
    expect(updateData).not.toHaveProperty("tokenVersion");
  });
});

// ---------------------------------------------------------------------------
// 4. P0-4: Email Delivery Env Priority (RESEND_FROM_EMAIL > EMAIL_FROM > DEFAULT)
// ---------------------------------------------------------------------------

describe("P0-4: Email sender env priority & configuration detection (email.ts)", () => {
  const sampleEmailInput = {
    to: "user@example.com",
    orderCode: "OD202601",
    fullName: "Test User",
    total: 2_000_000,
    paymentStatus: "PAID",
    voucherUrl: "https://travelvn.example.com/orders/OD202601/voucher",
    items: [],
  };

  it("detects RESEND_API_KEY configuration accurately", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(isEmailDeliveryConfigured()).toBe(false);

    vi.stubEnv("RESEND_API_KEY", "   ");
    expect(isEmailDeliveryConfigured()).toBe(false);

    vi.stubEnv("RESEND_API_KEY", "re_live_abc");
    expect(isEmailDeliveryConfigured()).toBe(true);
  });

  it("prefers RESEND_FROM_EMAIL over EMAIL_FROM over DEFAULT_FROM_EMAIL", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ id: "ok" }), { status: 200 }));

    // 1. RESEND_FROM_EMAIL wins when both are set
    vi.stubEnv("RESEND_FROM_EMAIL", "Primary <primary@travelvn.vn>");
    vi.stubEnv("EMAIL_FROM", "Fallback <fallback@travelvn.vn>");
    await sendOrderConfirmationEmail(sampleEmailInput);
    expect(JSON.parse(String(fetchSpy.mock.calls[0][1]?.body)).from).toBe(
      "Primary <primary@travelvn.vn>"
    );

    // 2. EMAIL_FROM used when RESEND_FROM_EMAIL is unset/blank
    vi.stubEnv("RESEND_FROM_EMAIL", "   ");
    vi.stubEnv("EMAIL_FROM", "Fallback <fallback@travelvn.vn>");
    await sendOrderConfirmationEmail(sampleEmailInput);
    expect(JSON.parse(String(fetchSpy.mock.calls[1][1]?.body)).from).toBe(
      "Fallback <fallback@travelvn.vn>"
    );

    // 3. DEFAULT_FROM_EMAIL used when both are unset
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    vi.stubEnv("EMAIL_FROM", "");
    await sendOrderConfirmationEmail(sampleEmailInput);
    expect(JSON.parse(String(fetchSpy.mock.calls[2][1]?.body)).from).toBe(
      "VN.TRAVEL <onboarding@resend.dev>"
    );
  });
});

// ---------------------------------------------------------------------------
// 5. P0-7: Scoped Coupon Calculation & Reopen Reclaim Guard
// ---------------------------------------------------------------------------

describe("P0-7: Scoped coupons discount only eligible items & reclaimCouponUsageOnReopenTx", () => {
  it("applies scoped percent & fixed coupons strictly to eligible items in multi-item carts", async () => {
    // Percent coupon (10%) scoped to tour-eligible only: cart has 2M eligible + 8M unrelated = 10M total.
    // Must discount 10% of 2M = 200,000 (NOT 10% of 10M = 1,000,000).
    const percentTx = {
      coupon: {
        findFirst: vi.fn().mockResolvedValue(
          makeCouponRow({
            code: "TOUR10",
            discountType: CouponDiscountType.PERCENT,
            value: 10,
            maxDiscountVND: 2_000_000,
            applicableTourIds: ["tour-eligible"],
          })
        ),
      },
    } as unknown as Prisma.TransactionClient;

    const percentRes = await validateAndCalculateDbCoupon({
      rawCode: "TOUR10",
      subTotal: 10_000_000,
      isAuthenticated: true,
      items: [
        { tourId: "tour-eligible", categoryId: "cat-1", lineTotal: 2_000_000 },
        { tourId: "tour-unrelated", categoryId: "cat-2", lineTotal: 8_000_000 },
      ],
      tx: percentTx,
    });

    expect(percentRes.valid).toBe(true);
    expect(percentRes.discount).toBe(200_000);

    // Fixed coupon (500,000 VND) scoped to cat-beach only: eligible item is 300,000, unrelated is 5,000,000.
    // Must cap discount at eligibleSubTotal = 300,000 (never spill into unrelated item).
    const fixedTx = {
      coupon: {
        findFirst: vi.fn().mockResolvedValue(
          makeCouponRow({
            code: "BEACH500",
            discountType: CouponDiscountType.FIXED,
            value: 500_000,
            maxDiscountVND: 500_000,
            applicableCategoryIds: ["cat-beach"],
          })
        ),
      },
    } as unknown as Prisma.TransactionClient;

    const fixedRes = await validateAndCalculateDbCoupon({
      rawCode: "BEACH500",
      subTotal: 5_300_000,
      isAuthenticated: true,
      items: [
        { tourId: "tour-a", categoryId: "cat-beach", lineTotal: 300_000 },
        { tourId: "tour-b", categoryId: "cat-mountain", lineTotal: 5_000_000 },
      ],
      tx: fixedTx,
    });

    expect(fixedRes.valid).toBe(true);
    expect(fixedRes.discount).toBe(300_000);
  });

  it("reclaimCouponUsageOnReopenTx increments usedCount under limit and returns false when exhausted", async () => {
    const updateUnder = vi.fn().mockResolvedValue({});
    const txUnder = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      coupon: {
        findUnique: vi.fn().mockResolvedValue({ id: "cpn-1", usageLimit: 5, usedCount: 4 }),
        update: updateUnder,
      },
    } as unknown as Prisma.TransactionClient;

    expect(await reclaimCouponUsageOnReopenTx(txUnder, "summer10")).toBe(true);
    expect(updateUnder).toHaveBeenCalledWith({
      where: { id: "cpn-1" },
      data: { usedCount: { increment: 1 } },
    });

    const updateFull = vi.fn();
    const txFull = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      coupon: {
        findUnique: vi.fn().mockResolvedValue({ id: "cpn-1", usageLimit: 5, usedCount: 5 }),
        update: updateFull,
      },
    } as unknown as Prisma.TransactionClient;

    expect(await reclaimCouponUsageOnReopenTx(txFull, "summer10")).toBe(false);
    expect(updateFull).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// 6. P1-5: Append-Only Loyalty Ledger Multi-Cycle Tests (ADR-005)
// ---------------------------------------------------------------------------

describe("P1-5: Append-only Loyalty Ledger multi-cycle earn/revoke & redeem/refund/reclaim", () => {
  function createStatefulLoyaltyTx(initialUserPoints: number) {
    const ledger: Array<{
      userId: string;
      orderId: string | null;
      type: string;
      seq: number;
      points: number;
    }> = [];
    const userState = {
      loyaltyPoints: initialUserPoints,
      lifetimePoints: initialUserPoints,
    };
    const orderState = {
      id: "ord-ledger-1",
      code: "OD202655",
      userId: "usr-ledger-1",
      status: OrderStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      refundStatus: RefundStatus.NONE,
      total: 5_000_000,
      pointsRedeemed: 50,
      pointsEarned: 0,
      deleted: false,
    };

    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "row" }]),
      $executeRaw: vi.fn().mockResolvedValue(1),
      order: {
        findUnique: vi.fn().mockImplementation(async () => ({ ...orderState })),
        update: vi
          .fn()
          .mockImplementation(async ({ data }: { data: { pointsEarned?: number } }) => {
            if (data.pointsEarned !== undefined) orderState.pointsEarned = data.pointsEarned;
            return { ...orderState };
          }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(async () => ({ ...userState })),
        update: vi.fn().mockImplementation(
          async ({
            data,
          }: {
            data: {
              loyaltyPoints?: number | { increment?: number };
              lifetimePoints?: number | { increment?: number };
            };
          }) => {
            if (typeof data.loyaltyPoints === "number") {
              userState.loyaltyPoints = data.loyaltyPoints;
            } else if (data.loyaltyPoints?.increment) {
              userState.loyaltyPoints += data.loyaltyPoints.increment;
            }
            if (typeof data.lifetimePoints === "number") {
              userState.lifetimePoints = data.lifetimePoints;
            } else if (data.lifetimePoints?.increment) {
              userState.lifetimePoints += data.lifetimePoints.increment;
            }
            return { ...userState };
          }
        ),
        updateMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
              data,
            }: {
              where: { loyaltyPoints?: { gte?: number } };
              data: { loyaltyPoints?: { decrement?: number } };
            }) => {
              const required = where.loyaltyPoints?.gte ?? 0;
              const dec = data.loyaltyPoints?.decrement ?? 0;
              if (userState.loyaltyPoints < required) return { count: 0 };
              userState.loyaltyPoints -= dec;
              return { count: 1 };
            }
          ),
      },
      loyaltyTransaction: {
        findMany: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { type?: { in?: string[] } } }) => {
            const types = where.type?.in ?? [];
            return ledger.filter((row) => types.includes(row.type));
          }),
        create: vi.fn().mockImplementation(
          async ({
            data,
          }: {
            data: {
              userId: string;
              orderId: string | null;
              type: string;
              seq?: number;
              points: number;
            };
          }) => {
            ledger.push({
              userId: data.userId,
              orderId: data.orderId,
              type: data.type,
              seq: data.seq ?? 1,
              points: data.points,
            });
            return { id: `lt-${ledger.length}`, ...data };
          }
        ),
        delete: vi.fn(),
        deleteMany: vi.fn(),
      },
    };

    return { tx: tx as unknown as Prisma.TransactionClient, rawTx: tx, ledger, userState };
  }

  it("supports multi-cycle award -> revoke -> re-award with monotonic seq: 2 and zero deletions", async () => {
    const { tx, rawTx, ledger, userState } = createStatefulLoyaltyTx(100);

    // Cycle 1: award 50 pts (seq 1)
    const award1 = await awardOrderPointsIfEligibleTx(tx, "ord-ledger-1");
    expect(award1).toEqual({ awarded: true, points: 50 });
    expect(userState.loyaltyPoints).toBe(150);

    // Idempotent duplicate award is a no-op
    expect(await awardOrderPointsIfEligibleTx(tx, "ord-ledger-1")).toEqual({
      awarded: false,
      points: 0,
    });

    // Revoke 50 pts (seq 1)
    const revoke1 = await revokeEarnedPointsOnRefundTx(tx, "ord-ledger-1");
    expect(revoke1).toEqual({ revoked: true, points: 50 });
    expect(userState.loyaltyPoints).toBe(100);

    // Cycle 2: re-award appends ORDER_EARN with seq: 2
    const award2 = await awardOrderPointsIfEligibleTx(tx, "ord-ledger-1");
    expect(award2).toEqual({ awarded: true, points: 50 });
    expect(userState.loyaltyPoints).toBe(150);

    expect(ledger.map((r) => ({ type: r.type, seq: r.seq, points: r.points }))).toEqual([
      { type: "ORDER_EARN", seq: 1, points: 50 },
      { type: "ORDER_REFUND_REVOKE", seq: 1, points: -50 },
      { type: "ORDER_EARN", seq: 2, points: 50 },
    ]);
    expect(rawTx.loyaltyTransaction.delete).not.toHaveBeenCalled();
    expect(rawTx.loyaltyTransaction.deleteMany).not.toHaveBeenCalled();
  });

  it("supports multi-cycle redeem -> refund -> reclaim (ORDER_REDEEM_RECLAIM) -> second refund (seq: 2) append-only", async () => {
    const { tx, rawTx, ledger, userState } = createStatefulLoyaltyTx(200);

    // 1. Initial redeem (-50 -> balance 150)
    await redeemPointsForOrderTx(tx, {
      userId: "usr-ledger-1",
      orderId: "ord-ledger-1",
      orderCode: "OD202655",
      pointsToRedeem: 50,
    });
    expect(userState.loyaltyPoints).toBe(150);

    // 2. First cancel refunds redeemed points (+50 -> balance 200, seq: 1)
    const refund1 = await refundRedeemedPointsIfAnyTx(tx, "ord-ledger-1");
    expect(refund1).toEqual({ refunded: true, points: 50 });
    expect(userState.loyaltyPoints).toBe(200);

    // 3. Late-paid reopen reclaims points append-only (-50 -> balance 150, ORDER_REDEEM_RECLAIM seq: 1)
    const reclaim = await reconcileRedeemedPointsOnReopenTx(tx, {
      id: "ord-ledger-1",
      userId: "usr-ledger-1",
      pointsRedeemed: 50,
    });
    expect(reclaim).toEqual({ reconciled: true, insufficient: false });
    expect(userState.loyaltyPoints).toBe(150);

    // 4. Second cancellation refunds again (+50 -> balance 200, ORDER_REDEEM_REFUND seq: 2)
    const refund2 = await refundRedeemedPointsIfAnyTx(tx, "ord-ledger-1", "Hủy lần 2");
    expect(refund2).toEqual({ refunded: true, points: 50 });
    expect(userState.loyaltyPoints).toBe(200);

    expect(ledger.map((r) => ({ type: r.type, seq: r.seq, points: r.points }))).toEqual([
      { type: "ORDER_REDEEM", seq: 1, points: -50 },
      { type: "ORDER_REDEEM_REFUND", seq: 1, points: 50 },
      { type: "ORDER_REDEEM_RECLAIM", seq: 1, points: -50 },
      { type: "ORDER_REDEEM_REFUND", seq: 2, points: 50 },
    ]);
    expect(rawTx.loyaltyTransaction.delete).not.toHaveBeenCalled();
    expect(rawTx.loyaltyTransaction.deleteMany).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// 7. P1-3, P1-4, P1-6: CSP Sentry Origin, /openapi.json Route, parseJsonObject, Cloudinary AbortSignal
// ---------------------------------------------------------------------------

describe("P1-3, P1-4, P1-6: CSP header, /openapi.json route, parseJsonObject, and Cloudinary timeout signal", () => {
  it("buildCspHeader appends valid HTTPS Sentry origin, ignores malicious/malformed DSNs, and stays strict when unset", () => {
    const withSentry = buildCspHeader(
      "nonce-123",
      "https://publicKey@o123456.ingest.us.sentry.io/7890"
    );
    expect(withSentry).toContain("connect-src 'self' https://o123456.ingest.us.sentry.io");

    const withJsDsn = buildCspHeader("nonce-123", "javascript:alert(1)");
    expect(withJsDsn).toContain("connect-src 'self';");
    expect(withJsDsn).not.toContain("javascript:");

    const withMalformed = buildCspHeader("nonce-123", "not a valid dsn");
    expect(withMalformed).toContain("connect-src 'self';");

    const withUnset = buildCspHeader("nonce-123", "");
    expect(withUnset).toContain("connect-src 'self';");
  });

  it("GET /openapi.json returns 200 JSON with openapi 3.0.3, >= 85 paths, and Cache-Control", async () => {
    const res = getOpenApiSpec();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("max-age=3600");

    const spec = (await res.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(spec.openapi).toBe("3.0.3");
    expect(Object.keys(spec.paths).length).toBeGreaterThanOrEqual(85);
  });

  it("parseJsonObject returns 400 on malformed JSON, array, null, or primitive, and returns plain objects", async () => {
    const malformedReq = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: "{bad",
      headers: { "content-type": "application/json" },
    });
    const rMalformed = await parseJsonObject(malformedReq);
    expect(rMalformed.ok).toBe(false);
    if (!rMalformed.ok) {
      expect(rMalformed.response.status).toBe(400);
    }

    for (const rawPayload of ["[]", "null", '"just-a-string"']) {
      const req = new NextRequest("http://localhost/api/test", {
        method: "POST",
        body: rawPayload,
        headers: { "content-type": "application/json" },
      });
      const res = await parseJsonObject(req);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.response.status).toBe(400);
      }
    }

    const validReq = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ code: "GIAM10", count: 2 }),
      headers: { "content-type": "application/json" },
    });
    const rValid = await parseJsonObject(validReq);
    expect(rValid).toEqual({ ok: true, body: { code: "GIAM10", count: 2 } });
  });

  it("Cloudinary StorageService adapter passes an AbortSignal timeout to fetch", async () => {
    vi.stubEnv("CLOUDINARY_URL", "cloudinary://my_api_key:my_api_secret@my_cloud");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ secure_url: "https://res.cloudinary.com/my_cloud/img.png" }), {
        status: 200,
      })
    );

    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const file = new File([pngBytes], "sample.png", { type: "image/png" });

    const uploaded = await StorageService.uploadImage(file, pngBytes);
    expect(uploaded).toEqual({
      url: "https://res.cloudinary.com/my_cloud/img.png",
      provider: "cloudinary",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe("https://api.cloudinary.com/v1_1/my_cloud/image/upload");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });
});
