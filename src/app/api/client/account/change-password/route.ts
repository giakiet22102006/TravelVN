import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { getCurrentUser } from "@/lib/client-auth";
import { attachClientSessionCookie } from "@/lib/oauth";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { parseJsonObject } from "@/lib/request-json";
import { logger } from "@/lib/logger";

export async function PUT(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(
      `client-change-password:${currentUser.id}:${ip}`,
      5,
      10 * 60 * 1000
    );
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn thao tác đổi mật khẩu quá nhiều lần, vui lòng thử lại sau."
      );
    }

    const parsed = await parseJsonObject(req);
    if (!parsed.ok) return parsed.response;
    const { body } = parsed;
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (newPassword.length < 6) {
      return NextResponse.json(
        { message: "Mật khẩu mới phải có ít nhất 6 ký tự" },
        { status: 400 }
      );
    }

    const record = await prisma.user.findUnique({
      where: { id: currentUser.id },
      select: { id: true, password: true },
    });

    if (!record) {
      return NextResponse.json({ message: "Không tìm thấy tài khoản" }, { status: 404 });
    }

    if (record.password) {
      if (!currentPassword) {
        return NextResponse.json({ message: "Vui lòng nhập mật khẩu hiện tại" }, { status: 400 });
      }
      const isMatch = await verifyPassword(currentPassword, record.password);
      if (!isMatch) {
        return NextResponse.json({ message: "Mật khẩu hiện tại không chính xác" }, { status: 400 });
      }
    }

    const passwordHash = await hashPassword(newPassword);
    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        password: passwordHash,
        tokenVersion: { increment: 1 },
      },
      select: { tokenVersion: true },
    });

    const response = NextResponse.json({
      message: record.password
        ? "Đổi mật khẩu thành công!"
        : "Thiết lập mật khẩu đăng nhập thành công!",
    });

    return await attachClientSessionCookie(
      response,
      { ...currentUser, hasPassword: true },
      req,
      passwordHash,
      updatedUser.tokenVersion
    );
  } catch (error) {
    logger.error("PUT /api/client/account/change-password error:", error);
    return NextResponse.json({ message: "Lỗi đổi mật khẩu" }, { status: 500 });
  }
}
