import { NextRequest, NextResponse } from "next/server";
import { Prisma, RecordStatus } from "@prisma/client";
import type { MemberTier } from "@/types/ota";
import { prisma } from "./prisma";
import {
  buildCookieOptions,
  CLIENT_TOKEN_COOKIE,
  computePasswordSig,
  isHttpsRequest,
  signClientToken,
} from "./jwt";
import { CLIENT_USER_SELECT, toClientUserPublic, type ClientUserPublic } from "./client-auth";
import { grantWelcomeBonusTx } from "./loyalty";
import { claimVerifiedEmailOrdersTx } from "./order-claim";

export type SupportedOAuthProvider = "google";

export function parseOAuthProvider(raw: string): SupportedOAuthProvider | null {
  const lower = raw.trim().toLowerCase();
  if (lower === "google") return "google";
  return null;
}

export function hasRealOAuthConfig(provider: SupportedOAuthProvider): boolean {
  if (provider === "google") {
    return Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
    );
  }
  return false;
}

export function isOAuthSandboxEnabled(provider: SupportedOAuthProvider): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_OAUTH_SANDBOX === "true" &&
    !hasRealOAuthConfig(provider)
  );
}

export { sanitizeRedirectPath } from "./redirect-path";

export async function attachClientSessionCookie(
  res: NextResponse,
  user: ClientUserPublic,
  req: NextRequest,
  passwordHash?: string | null,
  tokenVersion?: number
) {
  const pwdSig = await computePasswordSig(passwordHash);
  const token = await signClientToken(
    {
      sub: user.id,
      email: user.email,
      pwdSig,
      ...(tokenVersion !== undefined ? { tv: tokenVersion } : {}),
    },
    "30d"
  );
  res.cookies.set(
    CLIENT_TOKEN_COOKIE,
    token,
    buildCookieOptions(30 * 24 * 60 * 60, isHttpsRequest(req))
  );
  return res;
}

type UpsertOAuthUserInput = {
  email: string;
  fullName: string;
  avatar?: string | null;
  provider: "GOOGLE";
  providerId: string;
  emailVerified?: boolean;
};

type UpsertOAuthUserResult = {
  user?: ClientUserPublic & { memberTier: MemberTier };
  passwordHash?: string | null;
  tokenVersion?: number;
  isNewUser?: boolean;
  claimedOrderCount?: number;
  pointsAwarded?: number;
  error?: string;
  errorCode?: string;
  status?: number;
};

async function upsertOAuthUserTx(
  tx: Prisma.TransactionClient,
  input: UpsertOAuthUserInput,
  email: string,
  fullName: string
): Promise<UpsertOAuthUserResult> {
  const existing = await tx.user.findUnique({
    where: { email },
    select: {
      ...CLIENT_USER_SELECT,
      password: true,
      providerId: true,
      deleted: true,
    },
  });

  if (existing && (existing.deleted || existing.status !== RecordStatus.ACTIVE)) {
    return {
      error: "Tài khoản của bạn đang bị tạm khóa. Vui lòng liên hệ CSKH.",
      errorCode: "account_locked",
      status: 403,
    };
  }

  let targetUserId: string;
  let isNewUser = false;

  if (existing) {
    if (input.emailVerified !== true) {
      return {
        error: "Email từ Google chưa được xác thực, không thể liên kết tài khoản sẵn có",
        status: 403,
      };
    }

    if (existing.providerId && existing.providerId !== input.providerId) {
      return {
        error: "Email này đã được liên kết với một tài khoản Google khác",
        status: 409,
      };
    }

    // Pre-hijacking protection: wipe pre-registered password & bump tokenVersion
    // before claiming verified email orders so any attacker-held JWT is revoked.
    const isUnlinkedCredentialAccount =
      Boolean(existing.password) && existing.providerId !== input.providerId;
    const isSameProviderLink = existing.providerId === input.providerId;

    const updated = await tx.user.update({
      where: { id: existing.id },
      data: {
        fullName: existing.fullName || fullName,
        avatar: existing.avatar || input.avatar || null,
        provider: isSameProviderLink ? existing.provider : input.provider,
        providerId: input.providerId,
        ...(isUnlinkedCredentialAccount ? { password: null, tokenVersion: { increment: 1 } } : {}),
      },
      select: { id: true },
    });
    targetUserId = updated.id;
  } else {
    const created = await tx.user.create({
      data: {
        fullName,
        email,
        avatar: input.avatar || null,
        provider: input.provider,
        providerId: input.providerId,
        status: RecordStatus.ACTIVE,
      },
      select: { id: true },
    });
    targetUserId = created.id;
    isNewUser = true;
    await grantWelcomeBonusTx(tx, created.id);
  }

  let claimedOrderCount = 0;
  let pointsAwarded = 0;
  if (input.emailVerified === true) {
    const claimRes = await claimVerifiedEmailOrdersTx(tx, targetUserId, email);
    claimedOrderCount = claimRes.claimedCount;
    pointsAwarded = claimRes.pointsAwarded;
  }

  const freshUser = await tx.user.findUniqueOrThrow({
    where: { id: targetUserId },
    select: {
      ...CLIENT_USER_SELECT,
      password: true,
      tokenVersion: true,
    },
  });

  return {
    user: toClientUserPublic(freshUser),
    passwordHash: freshUser.password,
    tokenVersion: freshUser.tokenVersion,
    isNewUser,
    claimedOrderCount,
    pointsAwarded,
  };
}

export async function upsertOAuthUser(input: UpsertOAuthUserInput): Promise<UpsertOAuthUserResult> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();

  if (!email || !fullName) {
    return {
      error: "Thiếu thông tin email hoặc họ tên từ Google",
      status: 400,
    };
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await prisma.$transaction((tx) => upsertOAuthUserTx(tx, input, email, fullName));
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        attempt === 0
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Failed to upsert OAuth user after retry");
}
