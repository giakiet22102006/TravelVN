import type { Instrumentation } from "next";
import { getValidatedEnv } from "@/lib/env";
import { redactUrlSecrets } from "@/lib/logger";
import { markShuttingDown } from "@/lib/runtime-state";

const SIGNALS_REGISTERED_KEY = Symbol.for("travelvn.runtime.signalsRegistered");
const SENSITIVE_HEADER_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "proxy-authorization",
]);

function stripSensitiveEventData<
  T extends {
    request?: {
      headers?: Record<string, string>;
      cookies?: Record<string, string>;
      url?: string;
      query_string?: string | Record<string, string> | Array<[string, string]>;
    };
  },
>(event: T): T {
  if (!event.request) {
    return event;
  }

  const nextHeaders: Record<string, string> = {};
  if (event.request.headers) {
    for (const [key, value] of Object.entries(event.request.headers)) {
      if (!SENSITIVE_HEADER_KEYS.has(key.toLowerCase())) {
        nextHeaders[key] = value;
      }
    }
    event.request.headers = nextHeaders;
  }

  if (event.request.cookies) {
    delete event.request.cookies;
  }

  if (typeof event.request.url === "string") {
    event.request.url = redactUrlSecrets(event.request.url);
  }

  if (typeof event.request.query_string === "string") {
    event.request.query_string = redactUrlSecrets(
      `?${event.request.query_string.replace(/^\?/, "")}`
    ).slice(1);
  }

  return event;
}

function registerNodeShutdownHooks(): void {
  const store = globalThis as unknown as Record<symbol, boolean | undefined>;
  if (store[SIGNALS_REGISTERED_KEY]) {
    return;
  }
  store[SIGNALS_REGISTERED_KEY] = true;

  // Flip health probes to 503 draining immediately on SIGTERM/SIGINT
  // without interfering with Next.js standalone server's own shutdown handler.
  process.once("SIGTERM", () => {
    markShuttingDown();
  });
  process.once("SIGINT", () => {
    markShuttingDown();
  });
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fail fast at runtime boot on missing/weak secrets or invalid URLs
    // (automatically bypassed during `next build` when NEXT_PHASE === "phase-production-build").
    getValidatedEnv();
    registerNodeShutdownHooks();
  }

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) {
    return;
  }

  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || "development",
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0.1),
    // @sentry/nextjs v11 replaced `sendDefaultPii: false` with granular `dataCollection` controls
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    beforeSend(event) {
      return stripSensitiveEventData(event);
    },
  });
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  errorContext
) => {
  if (!process.env.SENTRY_DSN?.trim()) {
    return;
  }

  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(error, request, errorContext);
};
