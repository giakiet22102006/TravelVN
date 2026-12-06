import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { buildDateRangeFilter } from "@/lib/admin-api";
import { USER_PUBLIC_SELECT } from "@/lib/permissions";
import { logger } from "@/lib/logger";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin("user_view");
    if (auth.error) return auth.error;

    const { searchParams } = req.nextUrl;
    const status = searchParams.get("status") || "";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const search = searchParams.get("search")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 10))
    );

    const where: Prisma.UserWhereInput = { deleted: false };

    if (status === "ACTIVE" || status === "INACTIVE" || status === "INITIAL") {
      where.status = status;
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
        { address: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...USER_PUBLIC_SELECT,
          loyaltyPoints: true,
          lifetimePoints: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return NextResponse.json({ items, total, page, limit });
  } catch (error) {
    logger.error("GET /api/admin/users error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách người dùng" },
      { status: 500 }
    );
  }
}

export async function POST() {
  const auth = await requireAdmin("user_edit");
  if (auth.error) return auth.error;

  return NextResponse.json(
    {
      message:
        "Không hỗ trợ tạo tài khoản khách hàng không mật khẩu từ trang quản trị. Khách hàng vui lòng tự đăng ký qua /register hoặc đăng nhập Google OAuth.",
    },
    { status: 405 }
  );
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin("user_edit");
    if (auth.error) return auth.error;

    const body = await req.json();
    const action = String(body.action || "");
    const ids: string[] = Array.isArray(body.ids) ? body.ids : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "Vui lòng chọn ít nhất một người dùng" },
        { status: 400 }
      );
    }

    if (action === "ACTIVE" || action === "INACTIVE") {
      await prisma.user.updateMany({
        where: { id: { in: ids }, deleted: false },
        data: { status: action },
      });
      return NextResponse.json({ message: "Cập nhật trạng thái thành công!" });
    }

    if (action === "DELETE") {
      await prisma.user.updateMany({
        where: { id: { in: ids } },
        data: { deleted: true },
      });
      return NextResponse.json({ message: "Đã xóa các người dùng đã chọn!" });
    }

    return NextResponse.json(
      { message: "Hành động không hợp lệ" },
      { status: 400 }
    );
  } catch (error) {
    logger.error("PATCH /api/admin/users error:", error);
    return NextResponse.json(
      { message: "Lỗi thực hiện thao tác hàng loạt" },
      { status: 500 }
    );
  }
}
