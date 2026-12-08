"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, Sparkles } from "lucide-react";
import { useClientMeta } from "@/components/client/ClientLayoutShell";
import type { TourAiReviewSummary } from "@/lib/ai";
import type { RatingBreakdownMap, TourReviewItem } from "@/lib/client-data";
import { ReviewStatsHeader } from "./reviews/ReviewStatsHeader";
import {
  ReviewFormCard,
  type ExistingViewerReview,
} from "./reviews/ReviewFormCard";
import { ReviewListFeed } from "./reviews/ReviewListFeed";

export interface TourReviewsStats {
  ratingAvg: number;
  reviewCount: number;
  ratingBreakdown: RatingBreakdownMap;
  aiReviewSummary: TourAiReviewSummary | null;
}

interface TourReviewsSectionProps {
  tourId: string;
  tourSlug: string;
  tourName: string;
  initialStats: TourReviewsStats;
  initialReviews: TourReviewItem[];
  onStatsChange?: (next: { ratingAvg: number; reviewCount: number }) => void;
}

export function TourReviewsSection({
  tourSlug,
  tourName,
  initialStats,
  initialReviews,
  onStatsChange,
}: TourReviewsSectionProps) {
  const { currentUser } = useClientMeta();

  const [reviews, setReviews] = useState<TourReviewItem[]>(initialReviews);
  const [stats, setStats] = useState<TourReviewsStats>(initialStats);
  const [ratingFilter, setRatingFilter] = useState<string>("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  const [isVerifiedBooking, setIsVerifiedBooking] = useState(false);
  const [existingReview, setExistingReview] =
    useState<ExistingViewerReview | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [commentInput, setCommentInput] = useState("");
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(
    initialStats.reviewCount > initialReviews.length
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setReviews(initialReviews);
    setStats(initialStats);
    setPage(1);
    setHasMore(initialStats.reviewCount > initialReviews.length);
  }, [tourSlug, initialReviews, initialStats]);

  useEffect(() => {
    if (!currentUser) {
      setIsVerifiedBooking(false);
      setExistingReview(null);
      setEditingReviewId(null);
      return;
    }

    let cancelled = false;
    async function checkViewerBooking() {
      try {
        const res = await fetch(
          `/api/client/tours/${encodeURIComponent(tourSlug)}/reviews?limit=1`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data.viewerState) {
          setIsVerifiedBooking(Boolean(data.viewerState.isVerifiedBooking));
          setExistingReview(data.viewerState.existingReview ?? null);
        }
      } catch {
        // Ignore transient network errors
      }
    }

    void checkViewerBooking();
    return () => {
      cancelled = true;
    };
  }, [currentUser, tourSlug]);

  async function applyFilter(nextRating: string, nextVerified: boolean) {
    setRatingFilter(nextRating);
    setVerifiedOnly(nextVerified);
    setLoadingList(true);
    setPage(1);
    try {
      const params = new URLSearchParams({ page: "1", limit: "10" });
      if (nextRating) params.set("rating", nextRating);
      if (nextVerified) params.set("verified", "true");

      const res = await fetch(
        `/api/client/tours/${encodeURIComponent(tourSlug)}/reviews?${params.toString()}`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.reviews)) {
        setReviews(data.reviews);
        setHasMore(data.reviews.length < (data.totalFiltered ?? 0));
      }
      if (data.stats) setStats(data.stats);
    } finally {
      setLoadingList(false);
    }
  }

  async function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "10",
      });
      if (ratingFilter) params.set("rating", ratingFilter);
      if (verifiedOnly) params.set("verified", "true");

      const res = await fetch(
        `/api/client/tours/${encodeURIComponent(tourSlug)}/reviews?${params.toString()}`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.reviews)) {
        setReviews((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          const merged = [
            ...prev,
            ...data.reviews.filter((r: TourReviewItem) => !seen.has(r.id)),
          ];
          setHasMore(merged.length < (data.totalFiltered ?? 0));
          return merged;
        });
        setPage(nextPage);
      }
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || reviewImages.length >= 4) return;

    setUploadingImage(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setFeedback({
          type: "error",
          text: data.message || "Tải ảnh lên thất bại (tối đa 5MB).",
        });
        return;
      }
      setReviewImages((prev) =>
        prev.length < 4 ? [...prev, String(data.url)] : prev
      );
    } catch {
      setFeedback({ type: "error", text: "Lỗi kết nối khi tải ảnh lên." });
    } finally {
      setUploadingImage(false);
    }
  }

  function startEditReview(target: {
    id: string;
    rating: number;
    comment: string;
    images?: string[];
  }) {
    setEditingReviewId(target.id);
    setRatingInput(target.rating);
    setCommentInput(target.comment);
    setReviewImages(
      Array.isArray(target.images) ? target.images.slice(0, 4) : []
    );
    setFeedback(null);
    const el = document.getElementById("tour-review-form");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cancelEditReview() {
    setEditingReviewId(null);
    setRatingInput(5);
    setCommentInput("");
    setReviewImages([]);
    setFeedback(null);
  }

  async function handleDeleteReview(reviewId: string) {
    setDeletingReviewId(reviewId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/client/tours/${encodeURIComponent(tourSlug)}/reviews/${encodeURIComponent(reviewId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.message || "Không thể xóa đánh giá lúc này.",
        });
        return;
      }
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      setExistingReview(null);
      if (editingReviewId === reviewId) cancelEditReview();
      setConfirmDeleteId(null);
      setFeedback({
        type: "success",
        text: data.message || "Đã xóa đánh giá của bạn.",
      });
      if (data.stats) {
        setStats(data.stats);
        onStatsChange?.({
          ratingAvg: data.stats.ratingAvg,
          reviewCount: data.stats.reviewCount,
        });
      }
    } catch {
      setFeedback({ type: "error", text: "Lỗi kết nối khi xóa đánh giá." });
    } finally {
      setDeletingReviewId(null);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const trimmed = commentInput.trim();
    if (trimmed.length < 10) {
      setFeedback({
        type: "error",
        text: "Vui lòng viết tối thiểu 10 ký tự để chia sẻ trải nghiệm thực tế của bạn.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/client/tours/${encodeURIComponent(tourSlug)}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviewId: editingReviewId || undefined,
            rating: ratingInput,
            comment: trimmed,
            images: reviewImages,
          }),
        }
      );
      const data = await res.json();

      if (!res.ok) {
        setFeedback({
          type: "error",
          text:
            data.message ||
            "Không thể đăng đánh giá lúc này. Vui lòng thử lại.",
        });
        return;
      }

      const saved = data.review as TourReviewItem | undefined;
      if (saved) {
        setExistingReview({
          id: saved.id,
          rating: saved.rating,
          comment: saved.comment,
          images: saved.images ?? [],
        });
      }
      setEditingReviewId(null);
      setCommentInput("");
      setRatingInput(5);
      setReviewImages([]);
      setFeedback({
        type: "success",
        text: data.message || "Cảm ơn bạn! Đánh giá đã được hiển thị ngay.",
      });

      if (data.stats) {
        setStats(data.stats);
        onStatsChange?.({
          ratingAvg: data.stats.ratingAvg,
          reviewCount: data.stats.reviewCount,
        });
      }

      if (ratingFilter !== "" || verifiedOnly) {
        await applyFilter("", false);
      } else if (saved) {
        setReviews((prev) => [
          saved,
          ...prev.filter((item) => item.id !== saved.id),
        ]);
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Lỗi kết nối máy chủ. Vui lòng thử lại.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="tour-reviews"
      className="mt-10 bg-white rounded-[14px] p-5 sm:p-7 border border-border-subtle shadow-sm font-lexend-deca"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="text-[22px] sm:text-[24px] font-bold text-ink flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-client-primary" />
            <span>Đánh Giá &amp; Bình Luận Khách Hàng</span>
          </h2>
          <p className="text-[13px] text-ink-muted mt-1">
            Phản hồi thực tế về hành trình {tourName}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-client-soft border border-client-border text-client-primary text-[12px] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Tích hợp AI Tóm tắt &amp; Kiểm duyệt</span>
        </div>
      </div>

      <ReviewStatsHeader
        stats={stats}
        ratingFilter={ratingFilter}
        verifiedOnly={verifiedOnly}
        onFilterRating={(r, v) => void applyFilter(r, v)}
      />

      <ReviewFormCard
        tourSlug={tourSlug}
        currentUser={currentUser}
        isVerifiedBooking={isVerifiedBooking}
        existingReview={existingReview}
        editingReviewId={editingReviewId}
        ratingInput={ratingInput}
        hoverRating={hoverRating}
        commentInput={commentInput}
        reviewImages={reviewImages}
        uploadingImage={uploadingImage}
        submitting={submitting}
        feedback={feedback}
        onSetRatingInput={setRatingInput}
        onSetHoverRating={setHoverRating}
        onSetCommentInput={setCommentInput}
        onUploadImage={handleUploadImage}
        onRemoveImage={(url) =>
          setReviewImages((prev) => prev.filter((item) => item !== url))
        }
        onStartEdit={startEditReview}
        onCancelEdit={cancelEditReview}
        onRequestDelete={setConfirmDeleteId}
        onSubmit={handleSubmitReview}
      />

      <ReviewListFeed
        reviews={reviews}
        loadingList={loadingList}
        ratingFilter={ratingFilter}
        verifiedOnly={verifiedOnly}
        hasMore={hasMore}
        loadingMore={loadingMore}
        currentUserId={currentUser?.id ?? null}
        failedAvatars={failedAvatars}
        confirmDeleteId={confirmDeleteId}
        deletingReviewId={deletingReviewId}
        lightboxImage={lightboxImage}
        onApplyFilter={(r, v) => void applyFilter(r, v)}
        onAvatarError={(id) =>
          setFailedAvatars((prev) => ({ ...prev, [id]: true }))
        }
        onStartEdit={startEditReview}
        onRequestDelete={setConfirmDeleteId}
        onConfirmDelete={(id) => void handleDeleteReview(id)}
        onLoadMore={() => void handleLoadMore()}
        onSelectLightbox={setLightboxImage}
      />
    </section>
  );
}
