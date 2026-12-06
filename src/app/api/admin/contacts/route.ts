import { NextRequest, NextResponse } from "next/server";
import { ContactStatus, ContactType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { buildDateRangeFilter } from "@/lib/admin-api";
import { logger } from "@/lib/logger";

function buildContactWhere(
  searchParams: URLSearchParams
): Prisma.ContactWhereInput {
  const status = searchParams.get("status");
  const type = searchParams.get("type");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const search = searchParams.get("search")?.trim();

  const where: Prisma.ContactWhereInput = { deleted: false };

  if (status === ContactStatus.NEW || status === ContactStatus.PROCESSED) {
    where.status = status;
  }

  if (Object.values(ContactType).includes(type as ContactType)) {
    where.type = type as ContactType;
  }

  const createdAtFilter = buildDateRangeFilter(startDate, endDate);
  if (createdAtFilter) {
    where.createdAt = createdAtFilter;
  }

  if (search) {
    where.OR = [
      { email: { contains: search, mode: "insensitive" } },
      { fullName: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
      { tourName: { contains: search, mode: "insensitive" } },
      { message: { contains: search, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin("contact_view");
    if (auth.error) return auth.error;

    const { searchParams } = req.nextUrl;
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 10))
    );
    const where = buildContactWhere(searchParams);

    const [items, total, groupedCounts] = await Promise.all([
      prisma.contact.findMany({
        where,
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.contact.count({ where }),
      prisma.contact.groupBy({
        by: ["type"],
        where: { deleted: false },
        _count: { _all: true },
      }),
    ]);

    const typeCounts: Record<string, number> = {
      TOUR_INQUIRY: 0,
      CALLBACK: 0,
      NEWSLETTER: 0,
    };
    for (const row of groupedCounts) {
      typeCounts[row.type] = row._count._all;
    }

    return NextResponse.json({ items, total, page, limit, typeCounts });
  } catch (error) {
    logger.error("GET /api/admin/contacts error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách liên hệ" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || "");
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];

    const auth = await requireAdmin(
      action === "DELETE" ? "contact_delete" : "contact_edit"
    );
    if (auth.error) return auth.error;

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "Vui lòng chọn ít nhất một liên hệ" },
        { status: 400 }
      );
    }

    if (action === "MARK_PROCESSED" || action === "MARK_NEW") {
      const isProcessed = action === "MARK_PROCESSED";
      await prisma.contact.updateMany({
        where: { id: { in: ids }, deleted: false },
        data: {
          status: isProcessed ? ContactStatus.PROCESSED : ContactStatus.NEW,
          processedById: isProcessed ? auth.admin.id : null,
          processedAt: isProcessed ? new Date() : null,
        },
      });
      return NextResponse.json({
        message: isProcessed
          ? "Đã đánh dấu đã liên hệ!"
          : "Đã chuyển về trạng thái chưa xử lý!",
      });
    }

    if (action === "DELETE") {
      await prisma.contact.updateMany({
        where: { id: { in: ids } },
        data: { deleted: true },
      });
      return NextResponse.json({ message: "Đã xóa các liên hệ đã chọn!" });
    }

    return NextResponse.json(
      { message: "Hành động không hợp lệ" },
      { status: 400 }
    );
  } catch (error) {
    logger.error("PATCH /api/admin/contacts error:", error);
    return NextResponse.json(
      { message: "Lỗi thực hiện thao tác hàng loạt" },
      { status: 500 }
    );
  }
}
