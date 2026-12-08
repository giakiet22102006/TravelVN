import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    globals: false,
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      reportsDirectory: "./coverage",
      include: [
        "src/lib/admin-api.ts",
        "src/lib/ai/fallback.ts",
        "src/lib/ai/intent-scoring.ts",
        "src/lib/ai-tools/classifiers.ts",
        "src/lib/ai-tools/guardrails.ts",
        "src/lib/audit.ts",
        "src/lib/cancellation-policy.ts",
        "src/lib/csv-export.ts",
        "src/lib/email-templates.ts",
        "src/lib/env.ts",
        "src/lib/format.ts",
        "src/lib/jwt.ts",
        "src/lib/knowledge/coupons.ts",
        "src/lib/logger.ts",
        "src/lib/loyalty.ts",
        "src/lib/oauth.ts",
        "src/lib/order-claim.ts",
        "src/lib/orders/order-errors.ts",
        "src/lib/orders/order-pricing.ts",
        "src/lib/orders/order-validation.ts",
        "src/lib/otp.ts",
        "src/lib/payment-webhook.ts",
        "src/lib/permissions.ts",
        "src/lib/qr.ts",
        "src/lib/rate-limit.ts",
        "src/lib/runtime-state.ts",
        "src/lib/storage.ts",
        "src/lib/upload-limits.ts",
      ],
      exclude: [
        "src/lib/prisma.ts",
        "src/lib/**/types.ts",
        "src/lib/knowledge/policies.ts",
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        statements: 80,
        branches: 70,
      },
    },
  },
});
