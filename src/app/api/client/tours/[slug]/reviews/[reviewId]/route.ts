import { NextRequest, NextResponse } from "next/server";
import { RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import {
  getTourRatingBreakdown,
  syncTourReviewStatsAndSummary,
} from "@/lib/review-service";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; reviewId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập để xóa đánh giá" },
        { status: 401 }
      );
    }

    const { slug, reviewId } = await params;
    const tour = await prisma.tour.findFirst({
      where: {
        deleted: false,
        status: RecordStatus.ACTIVE,
        OR: [{ slug }, { id: slug }],
      },
      select: { id: true },
    });

    if (!tour) {
      return NextResponse.json(
        { message: "Không tìm thấy tour" },
        { status: 404 }
      );
    }

    const review = await prisma.review.findFirst({
      where: {
        id: reviewId,
        tourId: tour.id,
        deleted: false,
      },
      select: { id: true, userId: true },
    });

    if (!review) {
      return NextResponse.json(
        { message: "Không tìm thấy đánh giá" },
        { status: 404 }
      );
    }

    if (review.userId !== user.id) {
      return NextResponse.json(
        { message: "Bạn không có quyền xóa đánh giá này" },
        { status: 403 }
      );
    }

    await prisma.review.update({
      where: { id: review.id },
      data: { deleted: true },
    });

    const [syncedStats, ratingBreakdown] = await Promise.all([
      syncTourReviewStatsAndSummary(tour.id),
      getTourRatingBreakdown(tour.id),
    ]);

    return NextResponse.json({
      message: "Đã xóa đánh giá của bạn.",
      stats: {
        ratingAvg: syncedStats?.ratingAvg ?? 5,
        reviewCount: syncedStats?.reviewCount ?? 0,
        ratingBreakdown,
        aiReviewSummary: syncedStats?.aiReviewSummary ?? null,
      },
    });
  } catch (error) {
    logger.error("DELETE /api/client/tours/[slug]/reviews/[reviewId] error:", error);
    return NextResponse.json(
      { message: "Lỗi hệ thống khi xóa đánh giá" },
      { status: 500 }
    );
  }
}
