import { expect, test } from "@playwright/test";

const DEMO_CLIENT_EMAIL = process.env.E2E_CLIENT_EMAIL || "levana@gmail.com";
const DEMO_CLIENT_PASSWORD = process.env.E2E_CLIENT_PASSWORD || "Admin@123";

test.describe("Member Retention Suite (Client Auth & Account Pages)", () => {
  test("logs in with seeded member account and accesses account, orders, travelers, and wishlist", async ({
    page,
  }) => {
    const loginRes = await page.goto("/login", {
      waitUntil: "networkidle",
    });
    expect(loginRes?.status()).toBe(200);

    const main = page.getByRole("main");
    const emailInput = main.locator("#login-email");
    const passwordInput = main.locator("#login-password");
    await emailInput.fill(DEMO_CLIENT_EMAIL);
    await passwordInput.fill(DEMO_CLIENT_PASSWORD);
    await expect(emailInput).toHaveValue(DEMO_CLIENT_EMAIL);

    const [loginApiRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/client/auth/login") &&
          res.request().method() === "POST"
      ),
      main.getByRole("button", { name: "Đăng Nhập", exact: true }).click(),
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
      await expect(page.getByRole("main")).toBeVisible();
    }
  });
});
