import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin, hasAdminPermission } from "@/lib/auth";
import { logger } from "@/lib/logger";

const AUDIT_LOG_PERMISSIONS = [
  "role_view",
  "admin_view",
  "role-view",
  "account-admin-view",
];

export async function GET(req: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }
    if (!hasAdminPermission(admin, AUDIT_LOG_PERMISSIONS)) {
      return NextResponse.json(
        { message: "Bạn không có quyền xem nhật ký kiểm toán" },
        { status: 403 }
      );
    }

    const { searchParams } = req.nextUrl;
    const action = searchParams.get("action")?.trim();
    const targetType = searchParams.get("targetType")?.trim();
    const search = searchParams.get("search")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 20))
    );

    const where: Prisma.AuditLogWhereInput = {};
    if (action) {
      where.action = action;
    }
    if (targetType) {
      where.targetType = targetType;
    }
    if (search) {
      where.OR = [
        { actorEmail: { contains: search, mode: "insensitive" } },
        { actorRole: { contains: search, mode: "insensitive" } },
        { action: { contains: search, mode: "insensitive" } },
        { targetType: { contains: search, mode: "insensitive" } },
        { targetId: { contains: search, mode: "insensitive" } },
        { ip: { contains: search, mode: "insensitive" } },
        { requestId: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total, actionRows, targetTypeRows] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        distinct: ["action"],
        select: { action: true },
        orderBy: { action: "asc" },
      }),
      prisma.auditLog.findMany({
        distinct: ["targetType"],
        select: { targetType: true },
        orderBy: { targetType: "asc" },
      }),
    ]);

    return NextResponse.json({
      items,
      total,
      page,
      limit,
      actionOptions: actionRows.map((row) => row.action).filter(Boolean),
      targetTypeOptions: targetTypeRows
        .map((row) => row.targetType)
        .filter(Boolean),
    });
  } catch (error) {
    logger.error("GET /api/admin/settings/audit-logs error:", error);
    return NextResponse.json(
      { message: "Lỗi tải nhật ký kiểm toán" },
      { status: 500 }
    );
  }
}
