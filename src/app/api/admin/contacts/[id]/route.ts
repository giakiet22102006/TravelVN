import { NextRequest, NextResponse } from "next/server";
import { ContactStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { logger } from "@/lib/logger";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("contact_edit");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.contact.findFirst({
      where: { id, deleted: false },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy thông tin liên hệ" },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const updateData: Prisma.ContactUpdateInput = {};

    if (
      body.status === ContactStatus.PROCESSED ||
      body.status === ContactStatus.NEW
    ) {
      const isProcessed = body.status === ContactStatus.PROCESSED;
      updateData.status = body.status;
      updateData.processedById = isProcessed ? auth.admin.id : null;
      updateData.processedAt = isProcessed ? new Date() : null;
    }

    if (body.adminNote !== undefined) {
      const trimmed = String(body.adminNote ?? "").trim();
      updateData.adminNote = trimmed || null;
    }

    const item = await prisma.contact.update({
      where: { id },
      data: updateData,
    });

    const message =
      updateData.status === ContactStatus.PROCESSED
        ? "Đã lưu ghi chú và đánh dấu đã liên hệ!"
        : updateData.status === ContactStatus.NEW
          ? "Đã chuyển lại trạng thái chưa xử lý!"
          : "Đã lưu ghi chú xử lý!";

    return NextResponse.json({ message, item });
  } catch (error) {
    logger.error("PATCH /api/admin/contacts/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi cập nhật thông tin liên hệ" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("contact_delete");
    if (auth.error) return auth.error;

    const { id } = await params;
    const existing = await prisma.contact.findFirst({
      where: { id, deleted: false },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy thông tin liên hệ" },
        { status: 404 }
      );
    }

    await prisma.contact.update({
      where: { id },
      data: { deleted: true },
    });

    return NextResponse.json({ message: "Xóa thông tin liên hệ thành công!" });
  } catch (error) {
    logger.error("DELETE /api/admin/contacts/[id] error:", error);
    return NextResponse.json(
      { message: "Lỗi xóa thông tin liên hệ" },
      { status: 500 }
    );
  }
}
