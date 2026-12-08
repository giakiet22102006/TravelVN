import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  extractPermissionStrings,
  isSuperAdmin,
  requireAdmin,
} from "@/lib/auth";
import { ALL_PERMISSION_KEYS } from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

const VALID_PERMISSIONS = new Set(ALL_PERMISSION_KEYS);

function sanitizePermissions(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<string>();
  for (const val of input) {
    const key = String(val);
    if (VALID_PERMISSIONS.has(key)) {
      unique.add(key);
    }
  }
  return Array.from(unique);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(["role_view", "role_edit"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const item = await prisma.role.findFirst({
      where: { id, deleted: false },
    });

    if (!item) {
      return NextResponse.json(
        { message: "Không tìm thấy nhóm quyền" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item });
  } catch (error) {
    logger.error("GET /api/admin/settings/roles/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi tải thông tin nhóm quyền" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("role_edit");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    if (id === "role-admin" && !isSuperAdmin(admin)) {
      return NextResponse.json(
        {
          message:
            "Chỉ Super Admin mới được phép chỉnh sửa nhóm quyền Quản trị viên hệ thống",
        },
        { status: 403 }
      );
    }

    const existing = await prisma.role.findFirst({
      where: { id, deleted: false },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy nhóm quyền" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { message: "Tên nhóm quyền không được để trống" },
        { status: 400 }
      );
    }

    const requestedPermissions = sanitizePermissions(body.permissions);
    if (!isSuperAdmin(admin)) {
      const callerPerms = new Set(
        extractPermissionStrings(admin.role?.permissions)
      );
      const unauthorized = requestedPermissions.filter(
        (key) => !callerPerms.has(key)
      );
      if (unauthorized.length > 0) {
        return NextResponse.json(
          {
            message:
              "Bạn không thể cấp quyền mà tài khoản của bạn không sở hữu",
          },
          { status: 403 }
        );
      }
    }

    const prevPerms = extractPermissionStrings(existing.permissions).sort();
    const nextPerms = [...requestedPermissions].sort();
    const permissionsChanged =
      prevPerms.length !== nextPerms.length ||
      prevPerms.some((p, idx) => p !== nextPerms[idx]);

    const item = await prisma.role.update({
      where: { id },
      data: {
        name,
        description: body.description ? String(body.description).trim() : null,
        permissions: requestedPermissions,
        updatedById: admin.id,
      },
    });

    if (permissionsChanged) {
      await prisma.adminAccount.updateMany({
        where: { roleId: id, id: { not: admin.id }, deleted: false },
        data: { tokenVersion: { increment: 1 } },
      });
    }

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "ROLE_UPDATED",
      targetType: "Role",
      targetId: item.id,
      meta: {
        name: item.name,
        permissionsChanged,
        permissionCount: requestedPermissions.length,
      },
      req,
    });

    return NextResponse.json({
      message: "Cập nhật nhóm quyền thành công!",
      item,
    });
  } catch (error) {
    logger.error("PUT /api/admin/settings/roles/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật nhóm quyền" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("role_delete");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    if (id === "role-admin" || id === admin.roleId) {
      return NextResponse.json(
        { message: "Không thể xóa nhóm quyền Quản trị viên hệ thống hoặc nhóm quyền bạn đang sử dụng" },
        { status: 400 }
      );
    }

    const assignedCount = await prisma.adminAccount.count({
      where: { roleId: id, deleted: false },
    });
    if (assignedCount > 0) {
      return NextResponse.json(
        { message: `Không thể xóa vì đang có ${assignedCount} tài khoản quản trị sử dụng nhóm quyền này` },
        { status: 400 }
      );
    }
    const existing = await prisma.role.findFirst({
      where: { id, deleted: false },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy nhóm quyền" },
        { status: 404 }
      );
    }

    await prisma.role.update({
      where: { id },
      data: { deleted: true, updatedById: admin.id },
    });

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "ROLE_DELETED",
      targetType: "Role",
      targetId: id,
      req,
    });

    return NextResponse.json({ message: "Xóa nhóm quyền thành công!" });
  } catch (error) {
    logger.error("DELETE /api/admin/settings/roles/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi xóa nhóm quyền" },
      { status: 500 }
    );
  }
}
