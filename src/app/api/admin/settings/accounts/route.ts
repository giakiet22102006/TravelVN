import { NextRequest, NextResponse } from "next/server";
import { Prisma, RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  canManageRolePermissions,
  type CurrentAdminRecord,
  hashPassword,
  requireAdmin,
} from "@/lib/auth";
import { buildDateRangeFilter } from "@/lib/admin-api";
import { ADMIN_ACCOUNT_PUBLIC_SELECT } from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

type RoleDescriptor = { id: string; permissions: unknown } | null;

function toRoleDescriptor(
  roleId: string | null,
  role: { id: string; permissions: unknown } | null
): RoleDescriptor {
  if (role) return role;
  return roleId ? { id: roleId, permissions: [] } : null;
}

async function authorizeAssignedRole(
  admin: CurrentAdminRecord,
  targetRoleId: string | null
): Promise<NextResponse | null> {
  if (!targetRoleId) return null;

  if (
    targetRoleId === "role-admin" &&
    !canManageRolePermissions(admin, { id: "role-admin", permissions: [] })
  ) {
    return NextResponse.json(
      {
        message:
          "Chỉ Super Admin mới được phép gán nhóm quyền Quản trị viên hệ thống",
      },
      { status: 403 }
    );
  }

  const targetRole = await prisma.role.findFirst({
    where: { id: targetRoleId, deleted: false },
    select: { id: true, permissions: true },
  });
  if (!targetRole) {
    return NextResponse.json(
      { message: "Nhóm quyền được chọn không tồn tại" },
      { status: 400 }
    );
  }
  if (!canManageRolePermissions(admin, targetRole)) {
    return NextResponse.json(
      {
        message:
          "Bạn không có quyền gán nhóm quyền chứa quyền vượt quá phạm vi của mình",
      },
      { status: 403 }
    );
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin("admin_view");
    if (auth.error) return auth.error;

    const { searchParams } = req.nextUrl;
    const status = searchParams.get("status") || "";
    const roleId = searchParams.get("roleId") || "";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const search = searchParams.get("search")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 10))
    );

    const where: Prisma.AdminAccountWhereInput = { deleted: false };

    if (Object.values(RecordStatus).includes(status as RecordStatus)) {
      where.status = status as RecordStatus;
    }
    if (roleId) {
      where.roleId = roleId;
    }

    const createdAtFilter = buildDateRangeFilter(startDate, endDate);
    if (createdAtFilter) {
      where.createdAt = createdAtFilter;
    }

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { positionCompany: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total, roles] = await Promise.all([
      prisma.adminAccount.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: ADMIN_ACCOUNT_PUBLIC_SELECT,
      }),
      prisma.adminAccount.count({ where }),
      prisma.role.findMany({
        where: { deleted: false },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ items, total, page, limit, roles });
  } catch (error) {
    logger.error("GET /api/admin/settings/accounts error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách tài khoản quản trị" },
      { status: 500 }
    );
  }
}

function parseOptionalTrimmed(value: unknown): string | null {
  return value ? String(value).trim() || null : null;
}

function parseAccountStatus(value: unknown): RecordStatus {
  return Object.values(RecordStatus).includes(value as RecordStatus)
    ? (value as RecordStatus)
    : RecordStatus.ACTIVE;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin("admin_create");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const body = await req.json();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!fullName || !email) {
      return NextResponse.json(
        { message: "Họ tên và Email không được để trống" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { message: "Mật khẩu phải có ít nhất 6 ký tự" },
        { status: 400 }
      );
    }

    const existing = await prisma.adminAccount.findUnique({
      where: { email },
      select: {
        id: true,
        deleted: true,
        roleId: true,
        role: { select: { id: true, permissions: true } },
      },
    });
    if (existing && !existing.deleted) {
      return NextResponse.json(
        { message: "Email tài khoản đã tồn tại" },
        { status: 409 }
      );
    }
    if (
      existing &&
      !canManageRolePermissions(
        admin,
        toRoleDescriptor(existing.roleId, existing.role)
      )
    ) {
      return NextResponse.json(
        {
          message:
            "Bạn không có quyền khôi phục tài khoản thuộc nhóm quyền vượt quá phạm vi của mình",
        },
        { status: 403 }
      );
    }

    const targetRoleId = parseOptionalTrimmed(body.roleId);
    const roleError = await authorizeAssignedRole(admin, targetRoleId);
    if (roleError) return roleError;

    const dataPayload = {
      fullName,
      email,
      phone: parseOptionalTrimmed(body.phone),
      positionCompany: parseOptionalTrimmed(body.positionCompany),
      roleId: targetRoleId,
      avatar: parseOptionalTrimmed(body.avatar),
      status: parseAccountStatus(body.status),
      password: await hashPassword(password),
      deleted: false,
      updatedById: admin.id,
    };

    const item = existing
      ? await prisma.adminAccount.update({
          where: { id: existing.id },
          data: { ...dataPayload, tokenVersion: { increment: 1 } },
          select: ADMIN_ACCOUNT_PUBLIC_SELECT,
        })
      : await prisma.adminAccount.create({
          data: { ...dataPayload, createdById: admin.id },
          select: ADMIN_ACCOUNT_PUBLIC_SELECT,
        });

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "ADMIN_ACCOUNT_CREATED",
      targetType: "AdminAccount",
      targetId: item.id,
      meta: {
        email: item.email,
        roleId: item.roleId,
        status: item.status,
        restored: Boolean(existing),
      },
      req,
    });

    return NextResponse.json(
      { message: "Tạo tài khoản quản trị thành công!", item },
      { status: 201 }
    );
  } catch (error) {
    logger.error("POST /api/admin/settings/accounts error:", error);
    return NextResponse.json(
      { message: "Lỗi tạo tài khoản quản trị" },
      { status: 500 }
    );
  }
}

const BULK_STATUS_ACTIONS = new Set(["ACTIVE", "INACTIVE", "INITIAL"]);

async function bulkUpdateAdminStatus(
  admin: {
    id: string;
    email: string;
    roleId?: string | null;
    role?: { name?: string | null } | null;
  },
  ids: string[],
  action: "ACTIVE" | "INACTIVE" | "INITIAL",
  req: NextRequest
): Promise<NextResponse> {
  if (ids.includes(admin.id)) {
    return NextResponse.json(
      { message: "Không thể tự thay đổi trạng thái tài khoản đang đăng nhập" },
      { status: 403 }
    );
  }

  await prisma.adminAccount.updateMany({
    where: { id: { in: ids }, deleted: false },
    data: {
      status: action,
      updatedById: admin.id,
      ...(action === "INACTIVE" ? { tokenVersion: { increment: 1 } } : {}),
    },
  });

  await recordAuditLog({
    actor: {
      id: admin.id,
      email: admin.email,
      role: admin.role?.name ?? admin.roleId ?? null,
    },
    action: "ADMIN_ACCOUNT_BULK_STATUS",
    targetType: "AdminAccount",
    meta: { ids, status: action },
    req,
  });

  return NextResponse.json({ message: "Cập nhật trạng thái thành công!" });
}

async function bulkDeleteAdminAccounts(
  admin: {
    id: string;
    email: string;
    roleId?: string | null;
    role?: { name?: string | null } | null;
  },
  ids: string[],
  req: NextRequest
): Promise<NextResponse> {
  const targetIds = ids.filter((id) => id !== admin.id);
  if (targetIds.length === 0) {
    return NextResponse.json(
      { message: "Không thể tự xóa tài khoản đang đăng nhập" },
      { status: 400 }
    );
  }

  await prisma.adminAccount.updateMany({
    where: { id: { in: targetIds } },
    data: {
      deleted: true,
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
    action: "ADMIN_ACCOUNT_BULK_DELETED",
    targetType: "AdminAccount",
    meta: { ids: targetIds },
    req,
  });

  return NextResponse.json({ message: "Đã xóa các tài khoản đã chọn!" });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || "");
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];

    const auth = await requireAdmin(
      action === "DELETE" ? "admin_delete" : "admin_edit"
    );
    if (auth.error) return auth.error;
    const { admin } = auth;

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "Vui lòng chọn ít nhất một tài khoản" },
        { status: 400 }
      );
    }

    const targetAccounts = await prisma.adminAccount.findMany({
      where: { id: { in: ids }, deleted: false },
      select: {
        id: true,
        roleId: true,
        role: { select: { id: true, permissions: true } },
      },
    });

    const hasUnauthorizedTarget = targetAccounts.some(
      (acc) =>
        !canManageRolePermissions(
          admin,
          toRoleDescriptor(acc.roleId, acc.role)
        )
    );
    if (hasUnauthorizedTarget) {
      return NextResponse.json(
        {
          message:
            "Bạn không có quyền thao tác trên tài khoản thuộc nhóm quyền vượt quá phạm vi của mình",
        },
        { status: 403 }
      );
    }

    if (BULK_STATUS_ACTIONS.has(action)) {
      return await bulkUpdateAdminStatus(
        admin,
        ids,
        action as "ACTIVE" | "INACTIVE" | "INITIAL",
        req
      );
    }

    if (action === "DELETE") {
      return await bulkDeleteAdminAccounts(admin, ids, req);
    }

    return NextResponse.json(
      { message: "Hành động không hợp lệ" },
      { status: 400 }
    );
  } catch (error) {
    logger.error("PATCH /api/admin/settings/accounts error:", error);
    return NextResponse.json(
      { message: "Lỗi thực hiện thao tác hàng loạt" },
      { status: 500 }
    );
  }
}
