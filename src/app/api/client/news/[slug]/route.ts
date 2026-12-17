import { NextRequest, NextResponse } from "next/server";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getClientNewsBySlug } from "@/lib/client-data";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export async function GET(_req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const data = await getClientNewsBySlug(slug);
    if (!data) {
      return NextResponse.json({ message: "Bài viết không tồn tại" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    logger.error("GET /api/client/news/[slug] error:", error);
    return NextResponse.json({ message: "Không thể tải bài viết" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`news-view:${ip}:${slug}`, 10, 60_000);
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn thao tác quá nhanh, vui lòng thử lại sau."
      );
    }
    await prisma.newsArticle.updateMany({
      where: {
        slug,
        deleted: false,
        status: RecordStatus.ACTIVE,
      },
      data: {
        views: { increment: 1 },
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error("POST /api/client/news/[slug] error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
