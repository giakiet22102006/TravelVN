import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildCookieOptions,
  CLIENT_TOKEN_COOKIE,
  isHttpsRequest,
} from "@/lib/jwt";
import { getCurrentUser } from "@/lib/client-auth";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: currentUser.id },
      data: { tokenVersion: { increment: 1 } },
    });

    const response = NextResponse.json({
      message: "Đã đăng xuất khỏi tất cả thiết bị thành công!",
    });
    response.cookies.set(
      CLIENT_TOKEN_COOKIE,
      "",
      buildCookieOptions(0, isHttpsRequest(req))
    );
    return response;
  } catch (error) {
    logger.error("POST /api/client/account/logout-all error:", error);
    return NextResponse.json(
      { message: "Lỗi khi đăng xuất khỏi tất cả thiết bị" },
      { status: 500 }
    );
  }
}
