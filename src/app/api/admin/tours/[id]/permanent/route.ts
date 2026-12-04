import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { logger } from "@/lib/logger";

export async function DELETE(
  _req: NextRequest,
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

    return NextResponse.json({ message: "Đã xóa vĩnh viễn tour!" });
  } catch (error) {
    logger.error("DELETE /api/admin/tours/[id]/permanent error:", error);
    return NextResponse.json(
      { message: "Lỗi khi xóa vĩnh viễn tour" },
      { status: 500 }
    );
  }
}
