import { NextRequest, NextResponse } from "next/server";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth";
import { CLIENT_USER_SELECT, toClientUserPublic } from "@/lib/client-auth";
import { attachClientSessionCookie } from "@/lib/oauth";
import {
  claimSingleGuestOrderTx,
  OrderClaimError,
  verifyOrderClaimToken,
} from "@/lib/order-claim";
import {
  checkRateLimitAsync,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

async function parseLoginBody(
  req: NextRequest
): Promise<{ body?: Record<string, unknown>; error?: NextResponse }> {
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        error: NextResponse.json(
          { message: "Dữ liệu đăng nhập không hợp lệ" },
          { status: 400 }
        ),
      };
    }
    return { body: raw as Record<string, unknown> };
  } catch {
    return {
      error: NextResponse.json(
        { message: "Payload JSON không hợp lệ" },
        { status: 400 }
      ),
    };
  }
}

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

function validateAccountForPasswordLogin(
  account: { password: string | null; provider: string; status: RecordStatus } | null
): NextResponse | null {
  if (!account) {
    return NextResponse.json(
      { message: "Email hoặc mật khẩu không đúng" },
      { status: 401 }
    );
  }
  if (!account.password) {
    const message =
      account.provider !== "CREDENTIALS"
        ? `Tài khoản này đang đăng nhập qua ${account.provider}. Vui lòng chọn nút đăng nhập ${account.provider} hoặc đặt mật khẩu sau khi đăng nhập.`
        : "Tài khoản chưa được thiết lập mật khẩu";
    return NextResponse.json({ message }, { status: 400 });
  }
  if (account.status !== RecordStatus.ACTIVE) {
    return NextResponse.json(
      { message: "Tài khoản của bạn đang bị tạm khóa" },
      { status: 403 }
    );
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const parsedBody = await parseLoginBody(req);
    if (parsedBody.error || !parsedBody.body) {
      return parsedBody.error!;
    }
    const body = parsedBody.body;
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const claimToken =
      typeof body.claimToken === "string" ? body.claimToken.trim() : "";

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

    const preCheckError = validateAccountForPasswordLogin(account);
    if (preCheckError) return preCheckError;

    const passwordHash = account!.password!;
    const isMatch = await verifyPassword(password, passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { message: "Email hoặc mật khẩu không đúng" },
        { status: 401 }
      );
    }

    let user = toClientUserPublic(account!, { hasPassword: true });
    let claimResult: Awaited<ReturnType<typeof claimSingleGuestOrderTx>> | null =
      null;

    if (claimToken) {
      const claimOutcome = await claimGuestOrderAfterLogin(
        account!.id,
        claimToken
      );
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
    return NextResponse.json(
      { message: "Có lỗi xảy ra khi đăng nhập" },
      { status: 500 }
    );
  }
}
