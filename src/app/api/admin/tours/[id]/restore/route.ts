import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { recordAuditLog } from "@/lib/audit";
import { logger } from "@/lib/logger";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin("tour_trash");
    if (auth.error) return auth.error;
    const { admin } = auth;

    const { id } = await params;
    await prisma.tour.update({
      where: { id },
      data: {
        deleted: false,
        deletedById: null,
        deletedAt: null,
        updatedById: admin.id,
      },
    });

    revalidateClientToursCache();

    await recordAuditLog({
      actor: {
        id: admin.id,
        email: admin.email,
        role: admin.role?.name ?? admin.roleId ?? null,
      },
      action: "TOUR_RESTORED",
      targetType: "Tour",
      targetId: id,
      req,
    });

    return NextResponse.json({ message: "Khôi phục tour thành công!" });
  } catch (error) {
    logger.error("POST /api/admin/tours/[id]/restore error:", error);
    return NextResponse.json(
      { message: "Lỗi khi khôi phục tour" },
      { status: 500 }
    );
  }
}
