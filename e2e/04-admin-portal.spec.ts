import { expect, test } from "@playwright/test";

const DEMO_ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || "levana@gmail.com";
const DEMO_ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || "Admin@123";

test.describe("Admin Portal Auth, RBAC Screens & X-Robots-Tag", () => {
  test("redirects unauthenticated admin access and logs into dashboard, departures, orders, and audit logs", async ({
    page,
    request,
  }) => {
    // Unauthenticated probe MUST redirect to /admin/account/login and include noindex header
    const unauthRes = await request.get("/admin/dashboard", {
      maxRedirects: 0,
    });
    expect([302, 307]).toContain(unauthRes.status());
    expect(unauthRes.headers()["location"]).toContain("/admin/account/login");
    expect(unauthRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    const loginPageRes = await page.goto("/admin/account/login", {
      waitUntil: "networkidle",
    });
    expect(loginPageRes?.status()).toBe(200);
    expect(loginPageRes?.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    const emailInput = page.locator('input[type="email"]');
    const passInput = page.locator('input[type="password"]');
    await emailInput.fill(DEMO_ADMIN_EMAIL);
    await passInput.fill(DEMO_ADMIN_PASSWORD);
    await expect(emailInput).toHaveValue(DEMO_ADMIN_EMAIL);

    const [authRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/auth/login") &&
          res.request().method() === "POST"
      ),
      page.getByRole("button", { name: "Đăng Nhập", exact: true }).click(),
    ]);
    expect(authRes.status()).toBe(200);

    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 15_000 });

    const adminPages = [
      "/admin/dashboard",
      "/admin/departures",
      "/admin/orders",
      "/admin/settings/audit-logs",
    ];

    for (const route of adminPages) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status()).toBe(200);
      expect(res?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
      await expect(page).not.toHaveURL(/\/admin\/account\/login/);
      await expect(page.locator("body")).not.toBeEmpty();
    }
  });
});
