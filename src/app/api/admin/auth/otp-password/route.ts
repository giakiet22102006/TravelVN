import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  RESET_TOKEN_COOKIE,
  buildCookieOptions,
  computePasswordSig,
  isHttpsRequest,
  signResetToken,
} from "@/lib/auth";
import {
  MAX_OTP_ATTEMPTS,
  buildOtpStorageKey,
  hashOtp,
  packOtpRecord,
  parseOtpRecord,
  verifyOtpConstantTime,
} from "@/lib/otp";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { parseJsonObject } from "@/lib/request-json";
import { logger } from "@/lib/logger";

async function verifyStoredAdminOtp(storageKey: string, otp: string): Promise<NextResponse | null> {
  const record = await prisma.forgotPassword.findFirst({
    where: { email: storageKey, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });

  if (!record) {
    return NextResponse.json({ message: "Mã OTP không đúng hoặc đã hết hạn" }, { status: 400 });
  }

  const { attempts, hash: storedHash } = parseOtpRecord(record.otp);
  const expectedHash = hashOtp(storageKey, otp);

  if (verifyOtpConstantTime(storedHash, expectedHash)) {
    return null;
  }

  const nextAttempts = attempts + 1;
  if (nextAttempts >= MAX_OTP_ATTEMPTS) {
    await prisma.forgotPassword.deleteMany({ where: { email: storageKey } });
    return NextResponse.json(
      {
        message: "Mã OTP đã bị vô hiệu hóa do nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.",
      },
      { status: 400 }
    );
  }

  await prisma.forgotPassword.update({
    where: { id: record.id },
    data: { otp: packOtpRecord(nextAttempts, storedHash) },
  });

  return NextResponse.json({ message: "Mã OTP không đúng hoặc đã hết hạn" }, { status: 400 });
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseJsonObject(req);
    if (!parsed.ok) return parsed.response;
    const { body } = parsed;
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const otp = String(body.otp || "").trim();

    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`admin-otp:${ip}:${email || "unknown"}`, 5, 5 * 60 * 1000);
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn đã thử xác thực OTP quá nhiều lần, vui lòng thử lại sau."
      );
    }

    if (!email || !otp) {
      return NextResponse.json({ message: "Vui lòng nhập email và mã OTP" }, { status: 400 });
    }

    const storageKey = buildOtpStorageKey("admin", email);
    const otpError = await verifyStoredAdminOtp(storageKey, otp);
    if (otpError) return otpError;

    const adminAccount = await prisma.adminAccount.findFirst({
      where: { email, deleted: false },
      select: { id: true, password: true },
    });

    if (!adminAccount) {
      return NextResponse.json({ message: "Mã OTP không đúng hoặc đã hết hạn" }, { status: 400 });
    }

    await prisma.forgotPassword.deleteMany({ where: { email: storageKey } });

    const pwdSig = await computePasswordSig(adminAccount.password);
    const resetToken = await signResetToken(email, pwdSig);
    const response = NextResponse.json({
      message: "Xác thực OTP thành công!",
    });

    response.cookies.set(
      RESET_TOKEN_COOKIE,
      resetToken,
      buildCookieOptions(10 * 60, isHttpsRequest(req))
    );

    return response;
  } catch (error) {
    logger.error("Verify OTP error:", error);
    return NextResponse.json({ message: "Lỗi xác thực OTP" }, { status: 500 });
  }
}
