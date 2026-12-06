import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { logger } from "@/lib/logger";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(["order_view", "setting_view"]);
    if (auth.error) return auth.error;

    const { searchParams } = req.nextUrl;
    const outcome = searchParams.get("outcome")?.trim();
    const signatureValid = searchParams.get("signatureValid");
    const search = searchParams.get("search")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.max(
      1,
      Math.min(50, Number(searchParams.get("limit") || 20))
    );

    const where: Prisma.PaymentWebhookLogWhereInput = {};
    if (outcome) {
      where.outcome = outcome;
    }
    if (signatureValid === "true") {
      where.signatureValid = true;
    } else if (signatureValid === "false") {
      where.signatureValid = false;
    }
    if (search) {
      where.OR = [
        { orderCode: { contains: search, mode: "insensitive" } },
        { eventId: { contains: search, mode: "insensitive" } },
        { provider: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total, outcomeRows] = await Promise.all([
      prisma.paymentWebhookLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.paymentWebhookLog.count({ where }),
      prisma.paymentWebhookLog.findMany({
        distinct: ["outcome"],
        select: { outcome: true },
        orderBy: { outcome: "asc" },
      }),
    ]);

    return NextResponse.json({
      items,
      total,
      page,
      limit,
      outcomeOptions: outcomeRows.map((r) => r.outcome).filter(Boolean),
    });
  } catch (error) {
    logger.error("GET /api/admin/settings/webhooks error:", error);
    return NextResponse.json(
      { message: "Lỗi tải nhật ký webhook thanh toán" },
      { status: 500 }
    );
  }
}
