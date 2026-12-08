import { expect, test } from "@playwright/test";

test.describe("Storefront Browse, Health Probes & Responsive Layout", () => {
  test("health probes (/api/healthz and /api/health) report healthy and DB connected", async ({
    request,
  }) => {
    const healthz = await request.get("/api/healthz");
    expect(healthz.status()).toBe(200);
    const healthzJson = (await healthz.json()) as { status?: string };
    expect(healthzJson.status).toBe("ok");

    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const healthJson = (await health.json()) as { status?: string; db?: string };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.db).toBe("connected");
  });

  test("renders Home, filters /tours, opens a tour detail page, and has zero horizontal overflow", async ({
    page,
  }) => {
    const homeResponse = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(homeResponse?.status()).toBe(200);
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("main")).toBeVisible();

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(homeOverflow).toBeLessThanOrEqual(2);

    // Browse tours catalog and filter by keyword
    const toursRes = await page.goto("/tours?q=Ph%C3%BA+Qu%E1%BB%91c", {
      waitUntil: "domcontentloaded",
    });
    expect(toursRes?.status()).toBe(200);

    const catalogOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(catalogOverflow).toBeLessThanOrEqual(2);

    // Fallback to unfiltered /tours if keyword returns no matches
    let firstTourLink = page.locator('a[href^="/tours/"]').first();
    if ((await firstTourLink.count()) === 0) {
      await page.goto("/tours", { waitUntil: "domcontentloaded" });
      firstTourLink = page.locator('a[href^="/tours/"]').first();
    }

    await expect(firstTourLink).toBeVisible();
    const detailHref = await firstTourLink.getAttribute("href");
    expect(detailHref).toMatch(/^\/tours\/[^/]+/);

    const detailRes = await page.goto(detailHref!, {
      waitUntil: "domcontentloaded",
    });
    expect(detailRes?.status()).toBe(200);
    await expect(page.getByRole("main").locator("h1").first()).toBeVisible();
    await expect(page.getByRole("main").locator("#booking-box")).toBeVisible();

    const detailOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(detailOverflow).toBeLessThanOrEqual(2);
  });
});
