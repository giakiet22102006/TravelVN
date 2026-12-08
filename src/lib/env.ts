import { z } from "zod";

const WEAK_SECRET_PATTERNS = [
  "replace-with-strong-random-secret",
  "placeholder",
  "dev-",
  "fallback-dev-secret",
  "changeme",
  "change-in-prod",
  "your-secret",
  "secret123",
  "test-secret",
];

export const MIN_PRODUCTION_SECRET_LENGTH = 32;

export function isWeakSecret(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (trimmed.length < MIN_PRODUCTION_SECRET_LENGTH) {
    return true;
  }
  const lower = trimmed.toLowerCase();
  return WEAK_SECRET_PATTERNS.some((pattern) => lower.includes(pattern));
}

function optionalNonEmptyString() {
  return z
    .string()
    .transform((val) => val.trim())
    .pipe(z.string().min(1))
    .optional()
    .or(z.literal("").transform(() => undefined));
}

const BaseEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  NEXT_PHASE: z.string().optional(),
  DATABASE_URL: optionalNonEmptyString(),
  JWT_SECRET: optionalNonEmptyString(),
  ADMIN_JWT_SECRET: optionalNonEmptyString(),
  PAYMENT_WEBHOOK_SECRET: optionalNonEmptyString(),
  CRON_SECRET: optionalNonEmptyString(),
  UPSTASH_REDIS_REST_URL: optionalNonEmptyString(),
  UPSTASH_REDIS_REST_TOKEN: optionalNonEmptyString(),
  NEXT_PUBLIC_APP_URL: optionalNonEmptyString(),
});

export type ValidatedEnv = z.infer<typeof BaseEnvSchema>;

export interface EnvValidationResult {
  ok: boolean;
  env?: ValidatedEnv;
  errors: string[];
}

export function isStrictProductionRuntime(
  env: Record<string, string | undefined> = process.env
): boolean {
  return (
    env.NODE_ENV === "production" &&
    env.NEXT_PHASE !== "phase-production-build"
  );
}

export function validateEnv(
  rawEnv: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const parsed = BaseEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`
      ),
    };
  }

  const data = parsed.data;
  const errors: string[] = [];

  if (data.UPSTASH_REDIS_REST_URL) {
    try {
      const url = new URL(data.UPSTASH_REDIS_REST_URL);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        errors.push("UPSTASH_REDIS_REST_URL must use http or https protocol");
      }
    } catch {
      errors.push("UPSTASH_REDIS_REST_URL must be a valid URL");
    }
  }

  if (data.NEXT_PUBLIC_APP_URL) {
    try {
      const url = new URL(data.NEXT_PUBLIC_APP_URL);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        errors.push("NEXT_PUBLIC_APP_URL must use http or https protocol");
      }
    } catch {
      errors.push("NEXT_PUBLIC_APP_URL must be a valid URL");
    }
  }

  if (isStrictProductionRuntime(rawEnv)) {
    if (isWeakSecret(data.JWT_SECRET)) {
      errors.push(
        `JWT_SECRET must be set, at least ${MIN_PRODUCTION_SECRET_LENGTH} characters, and not a placeholder/dev secret in production`
      );
    }

    const optionalSecrets: Array<
      ["ADMIN_JWT_SECRET" | "PAYMENT_WEBHOOK_SECRET" | "CRON_SECRET", string | undefined]
    > = [
      ["ADMIN_JWT_SECRET", data.ADMIN_JWT_SECRET],
      ["PAYMENT_WEBHOOK_SECRET", data.PAYMENT_WEBHOOK_SECRET],
      ["CRON_SECRET", data.CRON_SECRET],
    ];

    for (const [name, value] of optionalSecrets) {
      if (value !== undefined && isWeakSecret(value)) {
        errors.push(
          `${name} is set to a weak/placeholder value (must be at least ${MIN_PRODUCTION_SECRET_LENGTH} characters and not a placeholder/dev secret in production)`
        );
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, env: data, errors: [] };
}

let cachedEnv: ValidatedEnv | null = null;

/**
 * Fail-fast runtime environment validator. Throws immediately in production
 * (outside Next.js static build phase) if required secrets are missing or weak.
 */
export function getValidatedEnv(
  rawEnv: Record<string, string | undefined> = process.env,
  options?: { bypassCache?: boolean }
): ValidatedEnv {
  const useCache = rawEnv === process.env && !options?.bypassCache;
  if (useCache && cachedEnv) {
    return cachedEnv;
  }

  const result = validateEnv(rawEnv);
  if (!result.ok || !result.env) {
    throw new Error(
      `CRITICAL: Environment validation failed:\n- ${result.errors.join("\n- ")}`
    );
  }

  if (useCache) {
    cachedEnv = result.env;
  }
  return result.env;
}

export function resetValidatedEnvCache(): void {
  cachedEnv = null;
}
