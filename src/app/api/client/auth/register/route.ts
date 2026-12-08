import { NextRequest, NextResponse } from "next/server";
import { Prisma, RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { CLIENT_USER_SELECT, toClientUserPublic } from "@/lib/client-auth";
import { attachClientSessionCookie } from "@/lib/oauth";
import { grantWelcomeBonusTx } from "@/lib/loyalty";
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

interface ValidatedRegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  claimToken: string;
  parsedClaim: ReturnType<typeof verifyOrderClaimToken>;
}

async function parseRegisterJsonObject(
  req: NextRequest
): Promise<{ body?: Record<string, unknown>; response?: NextResponse }> {
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        response: NextResponse.json(
          { message: "Dữ liệu đăng ký không hợp lệ" },
          { status: 400 }
        ),
      };
    }
    return { body: raw as Record<string, unknown> };
  } catch {
    return {
      response: NextResponse.json(
        { message: "Payload JSON không hợp lệ" },
        { status: 400 }
      ),
    };
  }
}

async function parseAndValidateRegisterInput(
  req: NextRequest
): Promise<
  { ok: true; data: ValidatedRegisterInput } | { ok: false; response: NextResponse }
> {
  const parsedJson = await parseRegisterJsonObject(req);
  if (parsedJson.response || !parsedJson.body) {
    return { ok: false, response: parsedJson.response! };
  }
  const body = parsedJson.body;

  const fullName = String(body.fullName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const password = String(body.password || "");
  const claimToken =
    typeof body.claimToken === "string" ? body.claimToken.trim() : "";

  if (!fullName) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Vui lòng nhập họ và tên" },
        { status: 400 }
      ),
    };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Email không hợp lệ" },
        { status: 400 }
      ),
    };
  }

  if (phone && !/^(\+84|0)[0-9]{8,10}$/.test(phone.replace(/[\s.-]/g, ""))) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Số điện thoại không hợp lệ (ví dụ: 0912345678)" },
        { status: 400 }
      ),
    };
  }

  if (password.length < 6) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Mật khẩu phải có ít nhất 6 ký tự" },
        { status: 400 }
      ),
    };
  }

  const parsedClaim = claimToken ? verifyOrderClaimToken(claimToken) : null;
  if (claimToken && !parsedClaim) {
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

  return {
    ok: true,
    data: { fullName, email, phone, password, claimToken, parsedClaim },
  };
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(
      `client-register:${ip}`,
      5,
      10 * 60 * 1000
    );
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn đăng ký quá nhiều lần, vui lòng thử lại sau."
      );
    }

    const validated = await parseAndValidateRegisterInput(req);
    if (!validated.ok) return validated.response;
    const { fullName, email, phone, password, claimToken, parsedClaim } =
      validated.data;

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        {
          message:
            "Email này đã được sử dụng. Nếu bạn từng đăng nhập bằng Google, vui lòng chọn Tiếp tục với Google.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const { user, tokenVersion, claimResult } = await prisma.$transaction(
      async (tx) => {
        const created = await tx.user.create({
          data: {
            fullName,
            email,
            phone: phone || parsedClaim?.phone || null,
            password: passwordHash,
            provider: "CREDENTIALS",
            status: RecordStatus.ACTIVE,
          },
          select: { id: true },
        });

        await grantWelcomeBonusTx(tx, created.id);

        let claimed: Awaited<ReturnType<typeof claimSingleGuestOrderTx>> | null =
          null;
        if (claimToken) {
          claimed = await claimSingleGuestOrderTx(tx, {
            userId: created.id,
            claimToken,
          });
        }

        const freshUser = await tx.user.findUniqueOrThrow({
          where: { id: created.id },
          select: {
            ...CLIENT_USER_SELECT,
            password: true,
            tokenVersion: true,
          },
        });

        return {
          user: toClientUserPublic(freshUser, { hasPassword: true }),
          tokenVersion: freshUser.tokenVersion,
          claimResult: claimed,
        };
      }
    );

    const response = NextResponse.json(
      {
        message: "Đăng ký tài khoản thành công!",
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
      },
      { status: 201 }
    );
    return await attachClientSessionCookie(
      response,
      user,
      req,
      passwordHash,
      tokenVersion
    );
  } catch (error) {
    if (error instanceof OrderClaimError) {
      return NextResponse.json(
        { message: error.message, code: error.code },
        { status: error.status }
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          message:
            "Email này đã được sử dụng. Nếu bạn từng đăng nhập bằng Google, vui lòng chọn Tiếp tục với Google.",
        },
        { status: 409 }
      );
    }
    logger.error("POST /api/client/auth/register error:", error);
    return NextResponse.json(
      { message: "Có lỗi xảy ra khi đăng ký tài khoản" },
      { status: 500 }
    );
  }
}
