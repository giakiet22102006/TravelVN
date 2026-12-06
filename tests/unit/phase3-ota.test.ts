import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateCancellationPenalty } from "@/lib/cancellation-policy";
import {
  parseAndValidateOrderRequest,
  validateVatInvoice,
} from "@/lib/orders/order-validation";
import { OrderValidationError } from "@/lib/orders/order-errors";

function createOrderWithVat(vatInvoice: unknown): Record<string, unknown> {
  return {
    fullName: "Nguyen Van A",
    phone: "0912345678",
    email: "khachhang@example.com",
    agreedTerms: true,
    paymentMethod: "BANK_TRANSFER",
    vatInvoice,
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

describe("Cancellation penalty calculator (Asia/Ho_Chi_Minh boundaries)", () => {
  const nowVN = new Date("2026-06-01T10:00:00+07:00");
  const total = 10_000_000;

  it("charges 0% penalty when cancelling >= 15 days before departure", () => {
    const exact15 = calculateCancellationPenalty({
      departureDate: "2026-06-16T08:00:00+07:00",
      total,
      now: nowVN,
    });
    assert.equal(exact15.allowed, true);
    assert.equal(exact15.daysBeforeDeparture, 15);
    assert.equal(exact15.penaltyPercent, 0);
    assert.equal(exact15.penaltyAmount, 0);
    assert.equal(exact15.estimatedRefundAmount, 10_000_000);

    const farAhead = calculateCancellationPenalty({
      departureDate: "2026-06-25T08:00:00+07:00",
      total,
      now: nowVN,
    });
    assert.equal(farAhead.penaltyPercent, 0);
    assert.equal(farAhead.estimatedRefundAmount, 10_000_000);
  });

  it("charges 30% penalty for 7 to 14 days before departure", () => {
    for (const [depIso, expectedDays] of [
      ["2026-06-15T08:00:00+07:00", 14],
      ["2026-06-08T08:00:00+07:00", 7],
    ] as const) {
      const res = calculateCancellationPenalty({
        departureDate: depIso,
        total,
        now: nowVN,
      });
      assert.equal(res.allowed, true);
      assert.equal(res.daysBeforeDeparture, expectedDays);
      assert.equal(res.penaltyPercent, 30);
      assert.equal(res.penaltyAmount, 3_000_000);
      assert.equal(res.estimatedRefundAmount, 7_000_000);
    }
  });

  it("charges 50% penalty for 3 to 6 days before departure", () => {
    for (const [depIso, expectedDays] of [
      ["2026-06-07T08:00:00+07:00", 6],
      ["2026-06-04T08:00:00+07:00", 3],
    ] as const) {
      const res = calculateCancellationPenalty({
        departureDate: depIso,
        total,
        now: nowVN,
      });
      assert.equal(res.allowed, true);
      assert.equal(res.daysBeforeDeparture, expectedDays);
      assert.equal(res.penaltyPercent, 50);
      assert.equal(res.penaltyAmount, 5_000_000);
      assert.equal(res.estimatedRefundAmount, 5_000_000);
    }
  });

  it("charges 100% penalty with warning for 0 to 2 days before departure", () => {
    for (const [depIso, expectedDays] of [
      ["2026-06-03T08:00:00+07:00", 2],
      ["2026-06-01T23:00:00+07:00", 0],
    ] as const) {
      const res = calculateCancellationPenalty({
        departureDate: depIso,
        total,
        now: nowVN,
      });
      assert.equal(res.allowed, true);
      assert.equal(res.daysBeforeDeparture, expectedDays);
      assert.equal(res.penaltyPercent, 100);
      assert.equal(res.penaltyAmount, 10_000_000);
      assert.equal(res.estimatedRefundAmount, 0);
      assert.ok(res.warningMessage);
    }
  });

  it("disallows cancellation when tour has already departed (< 0 days)", () => {
    const past = calculateCancellationPenalty({
      departureDate: "2026-05-31T08:00:00+07:00",
      total,
      now: nowVN,
    });
    assert.equal(past.allowed, false);
    assert.equal(past.daysBeforeDeparture, -1);
    assert.equal(past.penaltyPercent, 100);
    assert.equal(past.estimatedRefundAmount, 0);
  });

  it("respects Asia/Ho_Chi_Minh calendar rollover across UTC midnight", () => {
    // 2026-06-01T18:30:00Z is 2026-06-02 01:30 in Vietnam (+07:00)
    const lateUtc = new Date("2026-06-01T18:30:00.000Z");
    const res = calculateCancellationPenalty({
      departureDate: "2026-06-16T08:00:00+07:00",
      total,
      now: lateUtc,
    });
    // From June 2 to June 16 VN time is 14 days (30% tier, NOT 15 days)
    assert.equal(res.daysBeforeDeparture, 14);
    assert.equal(res.penaltyPercent, 30);
  });
});

describe("VAT invoice (GTGT) order validation", () => {
  it("returns null when VAT invoice is omitted or disabled", () => {
    assert.equal(validateVatInvoice(undefined), null);
    assert.equal(validateVatInvoice(null), null);
    assert.equal(validateVatInvoice(false), null);
    assert.equal(validateVatInvoice({ enabled: false }), null);
  });

  it("accepts valid 10-digit and 13-digit Vietnamese MST tax codes", () => {
    const vat10 = validateVatInvoice({
      companyName: "Công ty TNHH Du Lịch ABC",
      taxCode: "0101234567",
      companyAddress: "285 Cách Mạng Tháng Tám, Q.10, TP.HCM",
      invoiceEmail: "ketoan@abc.vn",
    });
    assert.deepEqual(vat10, {
      companyName: "Công ty TNHH Du Lịch ABC",
      taxCode: "0101234567",
      companyAddress: "285 Cách Mạng Tháng Tám, Q.10, TP.HCM",
      invoiceEmail: "ketoan@abc.vn",
    });

    const parsedOrder = parseAndValidateOrderRequest(
      createOrderWithVat({
        companyName: "Chi nhánh Công ty XYZ",
        taxCode: "0312345678-001",
        companyAddress: "123 Lê Lợi, Quận 1, TP.HCM",
        invoiceEmail: "invoice@xyz.com.vn",
      })
    );
    assert.equal(parsedOrder.vatInvoice?.taxCode, "0312345678-001");
  });

  it("rejects missing fields, malformed taxCode, and invalid invoiceEmail with 400", () => {
    const invalidPayloads = [
      {
        companyName: "A",
        taxCode: "0101234567",
        companyAddress: "123 Lê Lợi, Q.1",
        invoiceEmail: "a@b.com",
      },
      {
        companyName: "Công ty ABC",
        taxCode: "010123456", // only 9 digits
        companyAddress: "123 Lê Lợi, Q.1",
        invoiceEmail: "a@b.com",
      },
      {
        companyName: "Công ty ABC",
        taxCode: "0101234567-12", // bad branch suffix
        companyAddress: "123 Lê Lợi, Q.1",
        invoiceEmail: "a@b.com",
      },
      {
        companyName: "Công ty ABC",
        taxCode: "0101234567",
        companyAddress: "HN", // too short
        invoiceEmail: "a@b.com",
      },
      {
        companyName: "Công ty ABC",
        taxCode: "0101234567",
        companyAddress: "123 Lê Lợi, Q.1",
        invoiceEmail: "not-an-email",
      },
    ];

    for (const bad of invalidPayloads) {
      assert.throws(
        () => parseAndValidateOrderRequest(createOrderWithVat(bad)),
        (err: unknown) => err instanceof OrderValidationError && err.status === 400
      );
    }
  });
});
