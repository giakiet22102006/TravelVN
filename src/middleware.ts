import { NextRequest, NextResponse } from "next/server";
import { ADMIN_TOKEN_COOKIE, verifyAdminToken } from "@/lib/jwt";

function buildCspHeader(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com https://img.vietqr.io",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin")) {
    const isAuthPage = pathname.startsWith("/admin/account");
    const token = req.cookies.get(ADMIN_TOKEN_COOKIE)?.value;
    const verified = token ? await verifyAdminToken(token) : null;

    if (!isAuthPage && !verified) {
      const loginUrl = new URL("/admin/account/login", req.url);
      return NextResponse.redirect(loginUrl);
    }

    if (isAuthPage && verified && pathname === "/admin/account/login") {
      const targetUrl = new URL("/admin/dashboard", req.url);
      return NextResponse.redirect(targetUrl);
    }
  }

  // Per-request cryptographic nonce so Next.js injects nonce attributes on hydration scripts
  // without falling back to 'unsafe-inline' in script-src.
  const nonce = btoa(crypto.randomUUID());
  const cspHeader = buildCspHeader(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
}

export const config = {
  matcher: [
    "/((?!api/|_next/static|_next/image|uploads/|favicon\\.ico|robots\\.txt|sitemap\\.xml|opengraph-image).*)",
  ],
};
