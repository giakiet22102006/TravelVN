import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageRolePermissions, type CurrentAdminRecord } from "@/lib/auth";

export type RoleDescriptor = { id: string; permissions: unknown } | null;

export function toRoleDescriptor(
  roleId: string | null,
  role: { id: string; permissions: unknown } | null
): RoleDescriptor {
  if (role) return role;
  return roleId ? { id: roleId, permissions: [] } : null;
}

export async function authorizeAssignedRole(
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

export function parseOptionalTrimmed(value: unknown): string | null {
  return value ? String(value).trim() || null : null;
}
