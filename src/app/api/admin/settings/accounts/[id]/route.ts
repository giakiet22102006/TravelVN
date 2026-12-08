import { NextRequest, NextResponse } from "next/server";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  canManageRolePermissions,
  type CurrentAdminRecord,
  hashPassword,
  requireAdmin,
} from "@/lib/auth";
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

async function authorizeAccountUpdate(
  admin: CurrentAdminRecord,
  existing: {
    id: string;
    roleId: string | null;
    status: RecordStatus;
    role: { id: string; permissions: unknown } | null;
  },
  targetRoleId: string | null,
  nextStatus: RecordStatus
): Promise<NextResponse | null> {
  const isSelfMutation =
    existing.id === admin.id &&
    (targetRoleId !== existing.roleId || nextStatus !== existing.status);
  if (isSelfMutation) {
    return NextResponse.json(
      {
        message:
          "Không thể tự thay đổi nhóm quyền hoặc trạng thái tài khoản của chính mình",
      },
      { status: 403 }
    );
  }

  if (
    !canManageRolePermissions(
      admin,
      toRoleDescriptor(existing.roleId, existing.role)
    )
  ) {
    return NextResponse.json(
      {
        message:
          "Bạn không có quyền chỉnh sửa tài khoản thuộc nhóm quyền vượt quá phạm vi của mình",
      },
      { status: 403 }
    );
  }

  return authorizeAssignedRole(admin, targetRoleId);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(["admin_view", "admin_edit"]);
    if (auth.error) return auth.error;

    const { id } = await params;
    const item = await prisma.adminAccount.findFirst({
      where: { id, deleted: false },
      select: ADMIN_ACCOUNT_PUBLIC_SELECT,
    });

    if (!item) {
      return NextResponse.json(
        { message: "Không tìm thấy tài khoản quản trị" },
        { status: 404 }
      );
    }

    return NextResponse.json({ item });
  } catch (error) {
    logger.error("GET /api/admin/settings/accounts/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi tải thông tin tài khoản" },
      { status: 500 }
    );
  }
}

function parseOptionalTrimmed(value: unknown): string | null {
  return value ? String(value).trim() || null : null;
}

function resolveTargetRoleId(
  rawRoleId: unknown,
  fallbackRoleId: string | null
): string | null {
  return rawRoleId === undefined ? fallbackRoleId : parseOptionalTrimmed(rawRoleId);
}

function resolveTargetStatus(
  rawStatus: unknown,
  fallbackStatus: RecordStatus
): RecordStatus {
  return Object.values(RecordStatus).includes(rawStatus as RecordStatus)
    ? (rawStatus as RecordStatus)
    : fallbackStatus;
}

function validateAdminAccountFields(body: Record<string, unknown>):
  | { ok: true; fullName: string; email: string; rawPassword: string }
  | { ok: false; response: NextResponse } {
  const fullName = String(body.fullName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const rawPassword = String(body.password || "");

  if (!fullName || !email) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Họ tên và Email không được để trống" },
        { status: 400 }
      ),
    };
  }
  if (rawPassword && rawPassword.length < 6) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Mật khẩu mới phải có ít nhất 6 ký tự" },
        { status: 400 }
      ),
    };
  }

  return { ok: true, fullName, email, rawPassword };
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("admin_edit");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    const existing = await prisma.adminAccount.findFirst({
      where: { id, deleted: false },
      select: {
        id: true,
        roleId: true,
        status: true,
        role: { select: { id: true, permissions: true } },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy tài khoản quản trị" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const targetRoleId = resolveTargetRoleId(body.roleId, existing.roleId);
    const status = resolveTargetStatus(body.status, existing.status);

    const authError = await authorizeAccountUpdate(
      admin,
      existing,
      targetRoleId,
      status
    );
    if (authError) return authError;

    const validated = validateAdminAccountFields(body);
    if (!validated.ok) return validated.response;
    const { fullName, email, rawPassword } = validated;

    const emailTaken = await prisma.adminAccount.findFirst({
      where: { email, NOT: { id } },
      select: { id: true },
    });
    if (emailTaken) {
      return NextResponse.json(
        { message: "Email đã được sử dụng bởi tài khoản khác" },
        { status: 409 }
      );
    }

    const shouldRevokeSessions =
      Boolean(rawPassword) ||
      targetRoleId !== existing.roleId ||
      (status === RecordStatus.INACTIVE &&
        existing.status !== RecordStatus.INACTIVE);

    const item = await prisma.adminAccount.update({
      where: { id },
      data: {
        fullName,
        email,
        phone: parseOptionalTrimmed(body.phone),
        positionCompany: parseOptionalTrimmed(body.positionCompany),
        roleId: targetRoleId,
        avatar: parseOptionalTrimmed(body.avatar),
        status,
        updatedById: admin.id,
        ...(rawPassword ? { password: await hashPassword(rawPassword) } : {}),
        ...(shouldRevokeSessions ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: ADMIN_ACCOUNT_PUBLIC_SELECT,
    });

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "ADMIN_ACCOUNT_UPDATED",
      targetType: "AdminAccount",
      targetId: item.id,
      meta: {
        email: item.email,
        prevRoleId: existing.roleId,
        nextRoleId: targetRoleId,
        prevStatus: existing.status,
        nextStatus: status,
        passwordChanged: Boolean(rawPassword),
        sessionsRevoked: shouldRevokeSessions,
      },
      req,
    });

    return NextResponse.json({
      message: "Cập nhật tài khoản quản trị thành công!",
      item,
    });
  } catch (error) {
    logger.error("PUT /api/admin/settings/accounts/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật tài khoản quản trị" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("admin_delete");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    if (id === admin.id) {
      return NextResponse.json(
        { message: "Không thể tự xóa tài khoản đang đăng nhập" },
        { status: 400 }
      );
    }

    const existing = await prisma.adminAccount.findFirst({
      where: { id, deleted: false },
      select: {
        id: true,
        roleId: true,
        role: { select: { id: true, permissions: true } },
      },
    });
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy tài khoản quản trị" },
        { status: 404 }
      );
    }

    if (
      !canManageRolePermissions(
        admin,
        toRoleDescriptor(existing.roleId, existing.role)
      )
    ) {
      return NextResponse.json(
        {
          message:
            "Bạn không có quyền xóa tài khoản thuộc nhóm quyền vượt quá phạm vi của mình",
        },
        { status: 403 }
      );
    }

    await prisma.adminAccount.update({
      where: { id },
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
      action: "ADMIN_ACCOUNT_DELETED",
      targetType: "AdminAccount",
      targetId: id,
      req,
    });

    return NextResponse.json({ message: "Xóa tài khoản quản trị thành công!" });
  } catch (error) {
    logger.error("DELETE /api/admin/settings/accounts/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi xóa tài khoản quản trị" },
      { status: 500 }
    );
  }
}
