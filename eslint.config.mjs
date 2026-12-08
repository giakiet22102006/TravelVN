import js from "@eslint/js";
import tseslint from "typescript-eslint";
import nextPlugin from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  {
    ignores: [".next/**", "node_modules/**", "dist/**", "build/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: {
      "@next/next": nextPlugin,
      "react-hooks": reactHooks,
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",

      // Clean-code guardrails
      "no-empty": "error",
      "no-var": "error",
      eqeqeq: ["warn", "smart"],
      "max-depth": ["warn", 3],
      "no-console": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      complexity: ["warn", 18],

      // Pragmatic baseline for existing codebase (warn instead of blocking)
      "@typescript-eslint/no-explicit-any": "warn",
      "@next/next/no-img-element": "off",
      "no-control-regex": "warn",
      "no-useless-escape": "warn",
      "no-useless-assignment": "warn",
    },
  }
);
