import { NextRequest, NextResponse } from "next/server";
import {
  buildCookieOptions,
  isHttpsRequest,
  OAUTH_STATE_COOKIE,
} from "@/lib/jwt";
import {
  attachClientSessionCookie,
  hasRealOAuthConfig,
  parseOAuthProvider,
  sanitizeRedirectPath,
  upsertOAuthUser,
} from "@/lib/oauth";
import { logger } from "@/lib/logger";

async function fetchGoogleProfile(code: string, redirectUri: string) {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: (process.env.GOOGLE_CLIENT_ID || "").trim(),
      client_secret: (process.env.GOOGLE_CLIENT_SECRET || "").trim(),
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    throw new Error("Không thể đổi mã xác thực Google");
  }
  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error("Thiếu Google access token");
  }

  const profileRes = await fetch(
    "https://www.googleapis.com/oauth2/v3/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }
  );
  if (!profileRes.ok) {
    throw new Error("Không thể lấy hồ sơ người dùng Google");
  }
  const profile = (await profileRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  return {
    providerId: profile.sub || "",
    email: profile.email || "",
    email_verified: Boolean(profile.email_verified),
    fullName: profile.name || profile.email?.split("@")[0] || "Khách Google",
    avatar: profile.picture || null,
  };
}

function redirectClearingOAuthState(
  req: NextRequest,
  targetPath: string
): NextResponse {
  const res = NextResponse.redirect(new URL(targetPath, req.nextUrl.origin));
  res.cookies.set(
    OAUTH_STATE_COOKIE,
    "",
    buildCookieOptions(0, isHttpsRequest(req))
  );
  return res;
}

function validateOAuthStateCookie(
  rawStateCookie: string,
  provider: string,
  stateParam: string
): { valid: boolean; nextPath: string } {
  try {
    const parsed = JSON.parse(rawStateCookie) as {
      provider?: string;
      state?: string;
      next?: string;
    };
    if (
      parsed.provider === provider &&
      parsed.state &&
      parsed.state === stateParam
    ) {
      return {
        valid: true,
        nextPath: sanitizeRedirectPath(parsed.next, "/account/orders"),
      };
    }
    return { valid: false, nextPath: "/account/orders" };
  } catch {
    return { valid: false, nextPath: "/account/orders" };
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: rawProvider } = await params;
  const provider = parseOAuthProvider(rawProvider);
  const origin = req.nextUrl.origin;

  if (!provider || !hasRealOAuthConfig(provider)) {
    return NextResponse.redirect(new URL("/login?error=oauth_config", origin));
  }

  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectClearingOAuthState(
      req,
      `/login?error=${encodeURIComponent(oauthError)}`
    );
  }

  const code = req.nextUrl.searchParams.get("code") || "";
  const stateParam = req.nextUrl.searchParams.get("state") || "";
  const rawStateCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value || "";
  const { valid: stateValid, nextPath } = validateOAuthStateCookie(
    rawStateCookie,
    provider,
    stateParam
  );

  if (!code || !stateValid) {
    return redirectClearingOAuthState(req, "/login?error=oauth_state");
  }

  try {
    const redirectUri = `${origin}/api/client/auth/oauth/google/callback`;
    const profile = await fetchGoogleProfile(code, redirectUri);

    if (profile.email_verified !== true) {
      return redirectClearingOAuthState(req, "/login?error=unverified_email");
    }

    const upserted = await upsertOAuthUser({
      email: profile.email,
      fullName: profile.fullName,
      avatar: profile.avatar,
      provider: "GOOGLE",
      providerId: profile.providerId,
      emailVerified: true,
    });

    if (!upserted.user) {
      const errorKey =
        upserted.errorCode === "account_locked"
          ? "account_locked"
          : encodeURIComponent(upserted.error || "oauth_failed");
      return redirectClearingOAuthState(req, `/login?error=${errorKey}`);
    }

    const response = redirectClearingOAuthState(req, nextPath);
    return await attachClientSessionCookie(
      response,
      upserted.user,
      req,
      upserted.passwordHash,
      upserted.tokenVersion
    );
  } catch (error) {
    logger.error("Google OAuth callback error:", error);
    return redirectClearingOAuthState(req, "/login?error=oauth_failed");
  }
}
