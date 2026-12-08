import { expect, test } from "@playwright/test";

test.describe("Direct Booking Checkout, Order Lookup & Security Headers", () => {
  test("selects a tour departure and proceeds directly to /checkout", async ({
    page,
  }) => {
    const toursRes = await page.goto("/tours", {
      waitUntil: "domcontentloaded",
    });
    expect(toursRes?.status()).toBe(200);

    const firstTourLink = page.locator('a[href^="/tours/"]').first();
    await expect(firstTourLink).toBeVisible();
    const href = await firstTourLink.getAttribute("href");
    expect(href).toBeTruthy();

    await page.goto(href!, { waitUntil: "networkidle" });
    const bookingBox = page.getByRole("main").locator("#booking-box");
    await expect(bookingBox).toBeVisible();

    const bookBtn = bookingBox.getByRole("button", {
      name: /Đặt Tour Ngay/i,
    });
    await expect(bookBtn).toBeVisible();
    await bookBtn.click();

    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Chuyến Đi/i
    );
  });

  test("renders /orders/lookup and enforces CSRF + security response headers", async ({
    page,
    request,
  }) => {
    const lookupRes = await page.goto("/orders/lookup", {
      waitUntil: "networkidle",
    });
    expect(lookupRes?.status()).toBe(200);

    const headers = lookupRes?.headers() || {};
    expect(headers["x-request-id"]).toBeTruthy();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");

    await expect(
      page.getByRole("heading", { level: 1, name: /Tra Cứu Đơn Hàng/i })
    ).toBeVisible();

    // Verify CSRF middleware rejects cross-site state-changing API requests
    const csrfBlocked = await request.post("/api/client/orders", {
      headers: {
        "content-type": "application/json",
        origin: "https://evil-attacker.example",
        "sec-fetch-site": "cross-site",
      },
      data: { fullName: "Attacker" },
    });
    expect(csrfBlocked.status()).toBe(403);
    expect(csrfBlocked.headers()["x-request-id"]).toBeTruthy();
  });
});
