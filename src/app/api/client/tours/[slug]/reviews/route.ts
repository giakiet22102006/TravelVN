import { NextRequest, NextResponse } from "next/server";
import { Prisma, RecordStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import { moderateReviewContent } from "@/lib/ai";
import {
  getTourRatingBreakdown,
  hasUserBookedTour,
  syncTourReviewStatsAndSummary,
} from "@/lib/review-service";
import { checkRateLimitAsync, rateLimitExceededResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const MAX_REVIEW_IMAGES = 4;

async function parseJsonObject(req: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const raw: unknown = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return null;
    }
    return raw as Record<string, unknown>;
  } catch {
    return null;
  }
}

function sanitizeReviewImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const valid: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    const isSafeUrl =
      trimmed.startsWith("https://") ||
      trimmed.startsWith("http://") ||
      trimmed.startsWith("/uploads/");
    if (!isSafeUrl || trimmed.startsWith("//")) continue;
    if (!valid.includes(trimmed)) {
      valid.push(trimmed);
    }
    if (valid.length >= MAX_REVIEW_IMAGES) break;
  }
  return valid;
}

async function findActiveTourBySlugOrId(slugOrId: string) {
  return prisma.tour.findFirst({
    where: {
      deleted: false,
      status: RecordStatus.ACTIVE,
      OR: [{ slug: slugOrId }, { id: slugOrId }],
    },
    select: {
      id: true,
      name: true,
      slug: true,
      ratingAvg: true,
      reviewCount: true,
      aiReviewSummary: true,
    },
  });
}

function serializeReview(review: {
  id: string;
  tourId: string;
  userId: string;
  rating: number;
  comment: string;
  images?: unknown;
  isVerifiedBooking: boolean;
  aiSentiment: string;
  adminReply: string | null;
  repliedAt: Date | null;
  createdAt: Date;
  user: { id: string; fullName: string; avatar: string | null };
}) {
  return {
    ...review,
    images: sanitizeReviewImages(review.images),
    repliedAt: review.repliedAt ? review.repliedAt.toISOString() : null,
    createdAt: review.createdAt.toISOString(),
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const tour = await findActiveTourBySlugOrId(slug);
    if (!tour) {
      return NextResponse.json({ message: "Không tìm thấy tour" }, { status: 404 });
    }

    const { searchParams } = req.nextUrl;
    const ratingRaw = searchParams.get("rating") || "";
    const validRatings = Array.from(
      new Set(
        ratingRaw
          .split(",")
          .map((part) => Number(part.trim()))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)
      )
    );
    const verifiedOnly = searchParams.get("verified") === "true";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(30, Math.max(1, Number(searchParams.get("limit") || 10)));

    const where: Prisma.ReviewWhereInput = {
      tourId: tour.id,
      deleted: false,
      status: RecordStatus.ACTIVE,
      ...(validRatings.length === 1
        ? { rating: validRatings[0] }
        : validRatings.length > 1
          ? { rating: { in: validRatings } }
          : {}),
      ...(verifiedOnly ? { isVerifiedBooking: true } : {}),
    };

    const [reviews, totalFiltered, ratingBreakdown, viewer] = await Promise.all([
      prisma.review.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          tourId: true,
          userId: true,
          rating: true,
          comment: true,
          images: true,
          isVerifiedBooking: true,
          aiSentiment: true,
          adminReply: true,
          repliedAt: true,
          createdAt: true,
          user: {
            select: { id: true, fullName: true, avatar: true },
          },
        },
      }),
      prisma.review.count({ where }),
      getTourRatingBreakdown(tour.id),
      getCurrentUser(),
    ]);

    let viewerState: {
      isLoggedIn: boolean;
      isVerifiedBooking: boolean;
      existingReviewId: string | null;
      existingReviewHidden: boolean;
      existingReview: {
        id: string;
        rating: number;
        comment: string;
        images: string[];
      } | null;
    } = {
      isLoggedIn: false,
      isVerifiedBooking: false,
      existingReviewId: null,
      existingReviewHidden: false,
      existingReview: null,
    };

    if (viewer) {
      const [isVerifiedBooking, existingReview] = await Promise.all([
        hasUserBookedTour(viewer.id, tour.id),
        prisma.review.findFirst({
          where: {
            tourId: tour.id,
            userId: viewer.id,
            deleted: false,
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            rating: true,
            comment: true,
            images: true,
            status: true,
          },
        }),
      ]);

      viewerState = {
        isLoggedIn: true,
        isVerifiedBooking,
        existingReviewId: existingReview?.id ?? null,
        existingReviewHidden: existingReview?.status === RecordStatus.INACTIVE,
        existingReview: existingReview
          ? {
              id: existingReview.id,
              rating: existingReview.rating,
              comment: existingReview.comment,
              images: sanitizeReviewImages(existingReview.images),
            }
          : null,
      };
    }

    return NextResponse.json({
      reviews: reviews.map(serializeReview),
      totalFiltered,
      page,
      limit,
      stats: {
        ratingAvg: tour.ratingAvg,
        reviewCount: tour.reviewCount,
        ratingBreakdown,
        aiReviewSummary: tour.aiReviewSummary,
      },
      viewerState,
    });
  } catch (error) {
    logger.error("GET /api/client/tours/[slug]/reviews error:", error);
    return NextResponse.json({ message: "Lỗi tải danh sách đánh giá" }, { status: 500 });
  }
}

const REVIEW_PUBLIC_SELECT = {
  id: true,
  tourId: true,
  userId: true,
  rating: true,
  comment: true,
  images: true,
  isVerifiedBooking: true,
  aiSentiment: true,
  adminReply: true,
  repliedAt: true,
  createdAt: true,
  user: { select: { id: true, fullName: true, avatar: true } },
} as const;

async function persistUserTourReview(params: {
  tourId: string;
  userId: string;
  reviewId: string;
  rating: number;
  comment: string;
  images: string[];
  isVerifiedBooking: boolean;
  aiSentiment: string;
}) {
  const { tourId, userId, reviewId, rating, comment, images, isVerifiedBooking, aiSentiment } =
    params;

  if (reviewId) {
    const existing = await prisma.review.findFirst({
      where: { id: reviewId, tourId, userId, deleted: false },
      select: { id: true, status: true },
    });
    if (!existing) {
      return {
        error: NextResponse.json(
          { message: "Không tìm thấy đánh giá để cập nhật" },
          { status: 404 }
        ),
      };
    }

    if (existing.status !== RecordStatus.ACTIVE) {
      return {
        error: NextResponse.json(
          {
            message: "Đánh giá này đã bị quản trị viên ẩn và không thể chỉnh sửa hoặc tự mở lại.",
          },
          { status: 403 }
        ),
      };
    }

    const review = await prisma.review.update({
      where: { id: existing.id },
      data: {
        rating,
        comment,
        images,
        isVerifiedBooking,
        aiSentiment,
      },
      select: REVIEW_PUBLIC_SELECT,
    });
    return { review };
  }

  const duplicate = await prisma.review.findFirst({
    where: { tourId, userId, deleted: false },
    select: { id: true },
  });
  if (duplicate) {
    return {
      error: NextResponse.json(
        {
          message: "Bạn đã đánh giá tour này rồi. Vui lòng chọn Sửa đánh giá để cập nhật.",
          existingReviewId: duplicate.id,
        },
        { status: 409 }
      ),
    };
  }

  try {
    const review = await prisma.review.create({
      data: {
        tourId,
        userId,
        rating,
        comment,
        images,
        isVerifiedBooking,
        aiSentiment,
        status: RecordStatus.ACTIVE,
      },
      select: REVIEW_PUBLIC_SELECT,
    });
    return { review };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.review.findFirst({
        where: { tourId, userId, deleted: false },
        select: { id: true },
      });
      return {
        error: NextResponse.json(
          {
            message: "Bạn đã đánh giá tour này rồi. Vui lòng chọn Sửa đánh giá để cập nhật.",
            existingReviewId: existing?.id ?? null,
          },
          { status: 409 }
        ),
      };
    }
    throw error;
  }
}

function parseAndValidateReviewBody(body: Record<string, unknown>):
  | {
      ok: true;
      rating: number;
      comment: string;
      reviewId: string;
      images: string[];
    }
  | { ok: false; response: NextResponse } {
  const rating = Math.round(Number(body.rating));
  const comment = String(body.comment || "").trim();
  const reviewId = body.reviewId ? String(body.reviewId).trim() : "";
  const images = sanitizeReviewImages(body.images);

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return {
      ok: false,
      response: NextResponse.json({ message: "Số sao đánh giá phải từ 1 đến 5" }, { status: 400 }),
    };
  }

  if (comment.length < 10 || comment.length > 1500) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Nội dung bình luận cần dài từ 10 đến 1500 ký tự" },
        { status: 400 }
      ),
    };
  }

  return { ok: true, rating, comment, reviewId, images };
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "Vui lòng đăng nhập để gửi đánh giá" }, { status: 401 });
    }

    const rateCheck = await checkRateLimitAsync(`client:review:${user.id}`, 5, 10 * 60 * 1000);
    if (!rateCheck.allowed) {
      return rateLimitExceededResponse(
        rateCheck.retryAfterSec,
        "Bạn gửi đánh giá quá nhanh, vui lòng thử lại sau ít phút."
      );
    }

    const { slug } = await params;
    const tour = await findActiveTourBySlugOrId(slug);
    if (!tour) {
      return NextResponse.json(
        { message: "Không tìm thấy tour hoặc tour đã ngừng hoạt động" },
        { status: 404 }
      );
    }

    const body = await parseJsonObject(req);
    if (!body) {
      return NextResponse.json({ message: "Payload JSON không hợp lệ" }, { status: 400 });
    }
    const validated = parseAndValidateReviewBody(body);
    if (!validated.ok) return validated.response;
    const { rating, comment, reviewId, images } = validated;

    // AI Feature #1: Auto-Moderation before persisting review
    const moderation = await moderateReviewContent(comment, rating);
    if (!moderation.allowed) {
      return NextResponse.json(
        {
          code: "AI_MODERATION_BLOCKED",
          message: moderation.reason || "Nội dung đánh giá chưa phù hợp tiêu chuẩn cộng đồng.",
          source: moderation.source,
        },
        { status: 422 }
      );
    }

    const isVerifiedBooking = await hasUserBookedTour(user.id, tour.id);
    const saved = await persistUserTourReview({
      tourId: tour.id,
      userId: user.id,
      reviewId,
      rating,
      comment,
      images,
      isVerifiedBooking,
      aiSentiment: moderation.sentiment,
    });
    if (saved.error || !saved.review) return saved.error!;

    // Recompute denormalized stats + AI Review Summary + invalidate cache
    const [syncedStats, ratingBreakdown] = await Promise.all([
      syncTourReviewStatsAndSummary(tour.id),
      getTourRatingBreakdown(tour.id),
    ]);

    return NextResponse.json(
      {
        message: "Cảm ơn bạn! Đánh giá đã được đăng ngay.",
        review: serializeReview(saved.review),
        moderationSource: moderation.source,
        stats: {
          ratingAvg: syncedStats?.ratingAvg ?? rating,
          reviewCount: syncedStats?.reviewCount ?? 1,
          ratingBreakdown,
          aiReviewSummary: syncedStats?.aiReviewSummary ?? null,
        },
      },
      { status: reviewId ? 200 : 201 }
    );
  } catch (error) {
    logger.error("POST /api/client/tours/[slug]/reviews error:", error);
    return NextResponse.json(
      { message: "Không thể gửi đánh giá lúc này. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
