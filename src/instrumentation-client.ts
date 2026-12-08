const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

type RouterTransitionHandler = (
  url: string,
  navigationType: string
) => void;

let captureRouterTransition: RouterTransitionHandler | undefined;

function sanitizeHeaders(
  headers: Record<string, string>
): Record<string, string> {
  const sanitized: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (lower !== "cookie" && lower !== "authorization") {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Only load and initialize the browser Sentry SDK when NEXT_PUBLIC_SENTRY_DSN
 * is explicitly configured so builds without Sentry pay zero client bundle cost.
 */
if (dsn) {
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || "development",
      tracesSampleRate: 0.1,
      // @sentry/nextjs v11 replaced `sendDefaultPii: false` with granular `dataCollection` controls
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
      beforeSend(event) {
        if (!event.request) {
          return event;
        }
        if (event.request.cookies) {
          delete event.request.cookies;
        }
        if (event.request.headers) {
          event.request.headers = sanitizeHeaders(event.request.headers);
        }
        return event;
      },
    });
    captureRouterTransition = Sentry.captureRouterTransitionStart;
  });
}

export function onRouterTransitionStart(
  url: string,
  navigationType: string
): void {
  captureRouterTransition?.(url, navigationType);
}
