import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildCsvWithBom, sanitizeCsvCell } from "@/lib/csv-export";
import {
  renderOrderStatusUpdateEmailHtml,
  renderPostTripReviewInviteEmailHtml,
  renderPreDepartureReminderEmailHtml,
} from "@/lib/email-templates";
import {
  sendOrderStatusUpdateEmail,
  sendPostTripReviewInviteEmail,
  sendPreDepartureReminderEmail,
} from "@/lib/email";

describe("CSV export RFC 4180 & formula injection protection", () => {
  it("neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR)", () => {
    assert.equal(
      sanitizeCsvCell("=cmd|' /C calc'!A0"),
      "'=cmd|' /C calc'!A0"
    );
    assert.equal(sanitizeCsvCell("+84912345678"), "'+84912345678");
    assert.equal(sanitizeCsvCell(-1), "'-1");
    assert.equal(sanitizeCsvCell("-100"), "'-100");
    assert.equal(sanitizeCsvCell("@SUM(A1:A5)"), "'@SUM(A1:A5)");
    assert.equal(sanitizeCsvCell("\t=1+1"), "'\t=1+1");
    assert.equal(sanitizeCsvCell("\r+2"), "\"'\r+2\"");
  });

  it("escapes quotes, commas, and newlines per RFC 4180", () => {
    assert.equal(sanitizeCsvCell('Nguyen "VIP" A'), '"Nguyen ""VIP"" A"');
    assert.equal(sanitizeCsvCell("Hà Nội, Việt Nam"), '"Hà Nội, Việt Nam"');
    assert.equal(sanitizeCsvCell("Line 1\nLine 2"), '"Line 1\nLine 2"');
    assert.equal(sanitizeCsvCell('=1+1,"evil"'), "\"'=1+1,\"\"evil\"\"\"");
    assert.equal(sanitizeCsvCell(null), "");
    assert.equal(sanitizeCsvCell(undefined), "");
  });

  it("prepends UTF-8 BOM and joins rows with CRLF while preserving Vietnamese", () => {
    const csv = buildCsvWithBom(
      ["STT", "Họ và tên", "SĐT", "Ghi chú"],
      [
        [1, "Nguyễn Văn Ánh", "+84912345678", "=HYPERLINK(\"http://evil\")"],
        [2, "Trần Thị B, Jr.", "0901234567", "Ăn chay"],
      ]
    );

    assert.equal(csv.startsWith("\uFEFF"), true);
    const lines = csv.slice(1).split("\r\n");
    assert.equal(lines.length, 3);
    assert.equal(lines[0], "STT,Họ và tên,SĐT,Ghi chú");
    assert.equal(
      lines[1],
      "1,Nguyễn Văn Ánh,'+84912345678,\"'=HYPERLINK(\"\"http://evil\"\")\""
    );
    assert.equal(lines[2], '2,"Trần Thị B, Jr.",0901234567,Ăn chay');
  });
});

describe("Lifecycle email templates HTML XSS escaping & fail-safe senders", () => {
  const xssPayload = `<script>alert("xss")</script>`;

  it("escapes HTML/XSS and sanitizes URLs in renderOrderStatusUpdateEmailHtml", () => {
    const paidHtml = renderOrderStatusUpdateEmailHtml({
      orderCode: `OD<123>`,
      fullName: xssPayload,
      statusKind: "APPROVED_PAID",
      total: 4_500_000,
      voucherUrl: "https://travelvn.example.com/orders/OD123/voucher",
    });
    assert.equal(paidHtml.includes("<script>"), false);
    assert.equal(paidHtml.includes("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"), true);
    assert.equal(paidHtml.includes("ĐÃ THANH TOÁN"), true);

    const cancelledHtml = renderOrderStatusUpdateEmailHtml({
      orderCode: "OD124",
      fullName: "Khách A",
      statusKind: "CANCELLED",
      total: 3_000_000,
      cancelReason: `<img src=x onerror=alert(1)>`,
      voucherUrl: "javascript:alert(1)",
    });
    assert.equal(cancelledHtml.includes("<img"), false);
    assert.equal(cancelledHtml.includes("&lt;img src=x onerror=alert(1)&gt;"), true);
    assert.equal(cancelledHtml.includes("javascript:"), false);

    const refundedHtml = renderOrderStatusUpdateEmailHtml({
      orderCode: "OD125",
      fullName: "Khách B",
      statusKind: "REFUNDED",
      total: 5_000_000,
      refundAmount: 3_500_000,
    });
    assert.equal(refundedHtml.includes("ĐÃ HOÀN TIỀN"), true);
    assert.equal(refundedHtml.includes("3.500.000đ"), true);
  });

  it("escapes HTML/XSS in renderPreDepartureReminderEmailHtml", () => {
    const html = renderPreDepartureReminderEmailHtml({
      orderCode: "OD200",
      fullName: xssPayload,
      tourName: `Tour <b>Đà Nẵng</b>`,
      departureDate: new Date("2026-06-15T00:00:00.000Z"),
      departureLocation: `<svg onload=alert(1)>Hà Nội`,
      departureCode: `DEP<1>`,
      airline: `VN<Air>`,
      flightOut: `VN123"`,
      flightBack: `VN124'`,
      voucherUrl: "javascript:void(0)",
    });

    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("<svg"), false);
    assert.equal(html.includes("<b>Đà Nẵng</b>"), false);
    assert.equal(html.includes("javascript:"), false);
    assert.equal(html.includes("&lt;b&gt;Đà Nẵng&lt;/b&gt;"), true);
    assert.equal(html.includes("15/06/2026"), true);
  });

  it("escapes HTML/XSS in renderPostTripReviewInviteEmailHtml", () => {
    const html = renderPostTripReviewInviteEmailHtml({
      orderCode: "OD300",
      fullName: xssPayload,
      tourName: `Phú Quốc <script>bad()</script>`,
      reviewUrl: "https://travelvn.example.com/tours/phu-quoc#reviews",
    });

    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("&lt;script&gt;bad()&lt;/script&gt;"), true);
    assert.equal(
      html.includes("https://travelvn.example.com/tours/phu-quoc#reviews"),
      true
    );

    const badUrlHtml = renderPostTripReviewInviteEmailHtml({
      orderCode: "OD301",
      fullName: "Khách C",
      tourName: "Sapa",
      reviewUrl: "javascript:alert(2)",
    });
    assert.equal(badUrlHtml.includes("javascript:"), false);
  });

  it("skips gracefully when recipient email is missing", async () => {
    const r1 = await sendOrderStatusUpdateEmail({
      to: "",
      orderCode: "OD400",
      fullName: "Test",
      statusKind: "APPROVED_PAID",
      total: 1_000_000,
    });
    const r2 = await sendPreDepartureReminderEmail({
      to: null,
      orderCode: "OD400",
      fullName: "Test",
      tourName: "Tour A",
      departureDate: "2026-07-01",
      departureLocation: "Hà Nội",
      voucherUrl: "https://travelvn.example.com/orders/OD400/voucher",
    });
    const r3 = await sendPostTripReviewInviteEmail({
      to: undefined,
      orderCode: "OD400",
      fullName: "Test",
      tourName: "Tour A",
      reviewUrl: "https://travelvn.example.com/tours/tour-a#reviews",
    });

    assert.deepEqual(r1, { sent: false, skipped: true });
    assert.deepEqual(r2, { sent: false, skipped: true });
    assert.deepEqual(r3, { sent: false, skipped: true });
  });
});
