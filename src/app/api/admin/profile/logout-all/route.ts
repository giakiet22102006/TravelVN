import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_TOKEN_COOKIE,
  buildCookieOptions,
  getCurrentAdmin,
  isHttpsRequest,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    await prisma.adminAccount.update({
      where: { id: admin.id },
      data: {
        tokenVersion: { increment: 1 },
        updatedById: admin.id,
      },
    });

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "ADMIN_LOGOUT_ALL",
      targetType: "AdminAccount",
      targetId: admin.id,
      req,
    });

    const response = NextResponse.json({
      message: "Đã đăng xuất khỏi tất cả thiết bị thành công!",
    });
    response.cookies.set(
      ADMIN_TOKEN_COOKIE,
      "",
      buildCookieOptions(0, isHttpsRequest(req))
    );
    return response;
  } catch (error) {
    logger.error("POST /api/admin/profile/logout-all error:", error);
    return NextResponse.json(
      { message: "Lỗi khi đăng xuất khỏi tất cả thiết bị" },
      { status: 500 }
    );
  }
}
