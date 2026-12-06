import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

function isValidBearerToken(header: string, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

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
