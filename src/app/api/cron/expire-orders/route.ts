import { NextRequest, NextResponse } from "next/server";
import { isValidBearerToken } from "@/lib/cron-auth";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret && process.env.NODE_ENV === "production") {
      logger.error(
        "GET /api/cron/expire-orders: CRON_SECRET is unset in production"
      );
      return NextResponse.json(
        { message: "Server cron secret is not configured" },
        { status: 500 }
      );
    }

    if (cronSecret) {
      const authHeader = req.headers.get("authorization") || "";
      if (!isValidBearerToken(authHeader, cronSecret)) {
        return NextResponse.json(
          { message: "Unauthorized cron request" },
          { status: 401 }
        );
      }
    }

    const released = await releaseExpiredOrderHolds({ limit: 200 });
    return NextResponse.json({ ok: true, released });
  } catch (error) {
    logger.error("GET /api/cron/expire-orders error:", error);
    return NextResponse.json(
      { message: "Lỗi xử lý hết hạn giữ chỗ" },
      { status: 500 }
    );
  }
}
