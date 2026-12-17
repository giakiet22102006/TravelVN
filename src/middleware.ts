import { NextRequest, NextResponse } from "next/server";
import { ADMIN_TOKEN_COOKIE, verifyAdminToken } from "@/lib/jwt";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SAFE_REQUEST_ID_REGEX = /^[A-Za-z0-9._:/-]{4,128}$/;

function resolveSentryConnectOrigin(sentryDsn?: string): string | null {
  const trimmed = sentryDsn?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed Sentry DSN so strict connect-src 'self' remains active
  }
  return null;
}

export function buildCspHeader(
  nonce: string,
  sentryDsn: string | undefined = process.env.NEXT_PUBLIC_SENTRY_DSN
): string {
  const isDev = process.env.NODE_ENV === "development";
  const sentryOrigin = resolveSentryConnectOrigin(sentryDsn);
  const connectSrc = sentryOrigin ? `connect-src 'self' ${sentryOrigin}` : "connect-src 'self'";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com https://img.vietqr.io https://*.googleusercontent.com",
    "font-src 'self' data:",
    connectSrc,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function resolveRequestId(headers: Headers): string {
  const candidate = headers.get("x-request-id")?.trim() || headers.get("x-vercel-id")?.trim();
  if (candidate && SAFE_REQUEST_ID_REGEX.test(candidate)) {
    return candidate;
  }
  return crypto.randomUUID();
}

export interface CsrfCheckRequest {
  method: string;
  headers: Headers;
  nextUrl: {
    pathname: string;
    origin: string;
  };
}

export interface CsrfValidationResult {
  allowed: boolean;
  reason?: string;
}

function collectAllowedOrigins(req: CsrfCheckRequest): Set<string> {
  const allowed = new Set<string>();

  if (req.nextUrl.origin && req.nextUrl.origin !== "null") {
    allowed.add(req.nextUrl.origin.toLowerCase());
  }

  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || req.headers.get("host")?.trim();
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host) {
    const cleanHost = host.toLowerCase();
    if (forwardedProto === "http" || forwardedProto === "https") {
      allowed.add(`${forwardedProto}://${cleanHost}`);
    } else {
      allowed.add(`https://${cleanHost}`);
      allowed.add(`http://${cleanHost}`);
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin.toLowerCase());
    } catch {
      // Ignore malformed NEXT_PUBLIC_APP_URL here; env.ts validates it separately
    }
  }

  return allowed;
}

/**
 * Defense-in-depth CSRF guard for state-changing API requests.
 * Rejects browser cross-site requests via Sec-Fetch-Site and Origin validation
 * while allowing non-browser clients (no Origin, no Sec-Fetch-Site: cross-site)
 * as well as HMAC/token-authenticated webhook and cron endpoints.
 */
export function validateCsrfOrigin(req: CsrfCheckRequest): CsrfValidationResult {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith("/api/")) {
    return { allowed: true };
  }

  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    return { allowed: true };
  }

  if (
    pathname === "/api/webhooks" ||
    pathname.startsWith("/api/webhooks/") ||
    pathname === "/api/cron" ||
    pathname.startsWith("/api/cron/")
  ) {
    return { allowed: true };
  }

  const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return { allowed: false, reason: "sec-fetch-site-cross-site" };
  }

  const originHeader = req.headers.get("origin")?.trim();
  if (originHeader) {
    let parsedOrigin: string;
    try {
      parsedOrigin = new URL(originHeader).origin.toLowerCase();
    } catch {
      return { allowed: false, reason: "invalid-origin" };
    }

    const allowedOrigins = collectAllowedOrigins(req);
    if (!allowedOrigins.has(parsedOrigin)) {
      return { allowed: false, reason: "origin-mismatch" };
    }
  }

  return { allowed: true };
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requestId = resolveRequestId(req.headers);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-request-id", requestId);

  if (pathname.startsWith("/api/")) {
    const csrf = validateCsrfOrigin(req);
    if (!csrf.allowed) {
      const blocked = NextResponse.json(
        { message: "Cross-site request blocked (CSRF)" },
        { status: 403 }
      );
      blocked.headers.set("x-request-id", requestId);
      if (pathname.startsWith("/api/admin")) {
        blocked.headers.set("X-Robots-Tag", "noindex, nofollow");
      }
      return blocked;
    }

    const apiResponse = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    apiResponse.headers.set("x-request-id", requestId);
    if (pathname.startsWith("/api/admin")) {
      apiResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
    return apiResponse;
  }

  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  if (isAdminPath) {
    const isAuthPage = pathname.startsWith("/admin/account");
    const token = req.cookies.get(ADMIN_TOKEN_COOKIE)?.value;
    const verified = token ? await verifyAdminToken(token) : null;

    if (!isAuthPage && !verified) {
      const loginUrl = new URL("/admin/account/login", req.url);
      const redirectRes = NextResponse.redirect(loginUrl);
      redirectRes.headers.set("x-request-id", requestId);
      redirectRes.headers.set("X-Robots-Tag", "noindex, nofollow");
      return redirectRes;
    }

    if (isAuthPage && verified && pathname === "/admin/account/login") {
      const targetUrl = new URL("/admin/dashboard", req.url);
      const redirectRes = NextResponse.redirect(targetUrl);
      redirectRes.headers.set("x-request-id", requestId);
      redirectRes.headers.set("X-Robots-Tag", "noindex, nofollow");
      return redirectRes;
    }
  }

  // Per-request cryptographic nonce so Next.js injects nonce attributes on hydration scripts
  // without falling back to 'unsafe-inline' in script-src.
  const nonce = btoa(crypto.randomUUID());
  const cspHeader = buildCspHeader(nonce);

  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", cspHeader);
  response.headers.set("x-request-id", requestId);
  if (isAdminPath) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|uploads/|favicon\\.ico|robots\\.txt|sitemap\\.xml|opengraph-image).*)",
  ],
};
