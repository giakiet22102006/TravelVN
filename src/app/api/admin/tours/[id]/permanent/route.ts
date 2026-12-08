import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("tour_trash");
    if (auth.error) return auth.error;

    const { id } = await params;
    await prisma.tour.delete({
      where: { id },
    });

    revalidateClientToursCache();

    await recordAuditLog({
      actor: {
        id: auth.admin.id,
        email: auth.admin.email,
        role: auth.admin.role?.name ?? auth.admin.roleId ?? null,
      },
      action: "TOUR_PERMANENT_DELETED",
      targetType: "Tour",
      targetId: id,
      req,
    });

    return NextResponse.json({ message: "Đã xóa vĩnh viễn tour!" });
  } catch (error) {
    logger.error("DELETE /api/admin/tours/[id]/permanent error:", error);
    return NextResponse.json(
      { message: "Lỗi khi xóa vĩnh viễn tour" },
      { status: 500 }
    );
  }
}
