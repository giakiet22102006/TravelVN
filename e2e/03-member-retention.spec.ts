import { expect, test } from "@playwright/test";

const DEMO_CLIENT_EMAIL = process.env.E2E_CLIENT_EMAIL || "levana@gmail.com";
const DEMO_CLIENT_PASSWORD = process.env.E2E_CLIENT_PASSWORD || "Admin@123";

test.describe("Member Retention Suite (Client Auth & Account Pages)", () => {
  test("logs in with seeded member account and accesses account, orders, travelers, and wishlist", async ({
    page,
  }) => {
    const loginRes = await page.goto("/login", {
      waitUntil: "domcontentloaded",
    });
    expect(loginRes?.status()).toBe(200);

    await page.locator("#login-email").fill(DEMO_CLIENT_EMAIL);
    await page.locator("#login-password").fill(DEMO_CLIENT_PASSWORD);

    const [loginApiRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/client/auth/login") &&
          res.request().method() === "POST"
      ),
      page.getByRole("button", { name: /Đăng Nhập/i }).click(),
    ]);
    expect(loginApiRes.status()).toBe(200);

    await expect(page).toHaveURL(/\/account/, { timeout: 15_000 });

    const protectedRoutes = [
      "/account",
      "/account/orders",
      "/account/travelers",
      "/account/wishlist",
    ];

    for (const route of protectedRoutes) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);
      await expect(page).not.toHaveURL(/\/login/);
      await expect(page.locator("main")).toBeVisible();
    }
  });
});
