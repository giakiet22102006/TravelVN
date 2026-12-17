import { NextRequest, NextResponse } from "next/server";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { CLIENT_USER_SELECT, toClientUserPublic } from "@/lib/client-auth";
import { attachClientSessionCookie } from "@/lib/oauth";
import { claimSingleGuestOrderTx, OrderClaimError, verifyOrderClaimToken } from "@/lib/order-claim";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { parseJsonObject } from "@/lib/request-json";
import { logger } from "@/lib/logger";

// Valid 60-char bcrypt hash (cost 12, matching hashPassword) executed when the
// account is missing or OAuth-only to equalize response timing and prevent enumeration.
const DUMMY_BCRYPT_HASH = "$2b$12$TPSnq.iJvdJ9yqWwH/YF..28AXQ5weWCVDcjz4rcewM5u0WUcpQ1W";
const INVALID_CREDENTIALS_MESSAGE = "Email hoặc mật khẩu không đúng";

async function claimGuestOrderAfterLogin(
  accountId: string,
  claimToken: string
): Promise<
  | {
      ok: true;
      user: ReturnType<typeof toClientUserPublic>;
      claimResult: Awaited<ReturnType<typeof claimSingleGuestOrderTx>>;
    }
  | { ok: false; response: NextResponse }
> {
  if (!verifyOrderClaimToken(claimToken)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          message: "Liên kết lưu đơn hàng không hợp lệ hoặc đã hết hạn.",
          code: "INVALID_TOKEN",
        },
        { status: 400 }
      ),
    };
  }

  try {
    const claimed = await prisma.$transaction(async (tx) => {
      const result = await claimSingleGuestOrderTx(tx, {
        userId: accountId,
        claimToken,
      });
      const freshUser = await tx.user.findUniqueOrThrow({
        where: { id: accountId },
        select: {
          ...CLIENT_USER_SELECT,
          password: true,
        },
      });
      return {
        user: toClientUserPublic(freshUser, { hasPassword: true }),
        claimResult: result,
      };
    });
    return { ok: true, ...claimed };
  } catch (err) {
    if (err instanceof OrderClaimError) {
      return {
        ok: false,
        response: NextResponse.json(
          { message: err.message, code: err.code },
          { status: err.status }
        ),
      };
    }
    throw err;
  }
}

async function verifyPasswordAccount(
  account: { password: string | null; status: RecordStatus } | null,
  password: string
): Promise<NextResponse | null> {
  if (!account || !account.password) {
    await verifyPassword(password, DUMMY_BCRYPT_HASH);
    return NextResponse.json({ message: INVALID_CREDENTIALS_MESSAGE }, { status: 401 });
  }

  const isMatch = await verifyPassword(password, account.password);
  if (!isMatch) {
    return NextResponse.json({ message: INVALID_CREDENTIALS_MESSAGE }, { status: 401 });
  }

  if (account.status !== RecordStatus.ACTIVE) {
    return NextResponse.json({ message: "Tài khoản của bạn đang bị tạm khóa" }, { status: 403 });
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const parsedBody = await parseJsonObject(req);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }
    const body = parsedBody.body;
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const password = String(body.password || "");
    const claimToken = typeof body.claimToken === "string" ? body.claimToken.trim() : "";

    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(
      `client-login:${ip}:${email || "unknown"}`,
      10,
      5 * 60 * 1000
    );
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn đăng nhập sai quá nhiều lần, vui lòng thử lại sau ít phút."
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { message: "Vui lòng nhập đầy đủ email và mật khẩu" },
        { status: 400 }
      );
    }

    const account = await prisma.user.findFirst({
      where: { email, deleted: false },
      select: {
        ...CLIENT_USER_SELECT,
        password: true,
        tokenVersion: true,
      },
    });

    const authError = await verifyPasswordAccount(account, password);
    if (authError) return authError;

    const passwordHash = account!.password!;

    let user = toClientUserPublic(account!, { hasPassword: true });
    let claimResult: Awaited<ReturnType<typeof claimSingleGuestOrderTx>> | null = null;

    if (claimToken) {
      const claimOutcome = await claimGuestOrderAfterLogin(account!.id, claimToken);
      if (!claimOutcome.ok) return claimOutcome.response;
      user = claimOutcome.user;
      claimResult = claimOutcome.claimResult;
    }

    const response = NextResponse.json({
      message: "Đăng nhập thành công!",
      user,
      ...(claimResult
        ? {
            claimedOrder: {
              ...claimResult.order,
              orderCode: claimResult.order.code,
            },
            pointsAwarded: claimResult.pointsAwarded,
          }
        : {}),
    });
    return await attachClientSessionCookie(
      response,
      user,
      req,
      passwordHash,
      account!.tokenVersion
    );
  } catch (error) {
    logger.error("POST /api/client/auth/login error:", error);
    return NextResponse.json({ message: "Có lỗi xảy ra khi đăng nhập" }, { status: 500 });
  }
}
