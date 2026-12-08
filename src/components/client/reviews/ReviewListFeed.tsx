"use client";

import { CheckCircle2, Edit3, Loader2, Star, Trash2, X } from "lucide-react";
import { formatDateVN } from "@/lib/format";
import type { TourReviewItem } from "@/lib/client-data";

const SENTIMENT_BADGE: Record<string, { label: string; className: string }> = {
  POSITIVE: {
    label: "Tích cực",
    className:
      "bg-status-success-bg text-status-success border-status-success-border",
  },
  NEUTRAL: {
    label: "Trung lập",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  NEGATIVE: {
    label: "Cần cải thiện",
    className: "bg-status-warn-bg text-status-warn border-status-warn-border",
  },
};

const FILTER_PILLS = [
  { label: "Tất cả", rating: "" },
  { label: "5 Sao", rating: "5" },
  { label: "4 Sao", rating: "4" },
  { label: "3 Sao", rating: "3" },
  { label: "1–2 Sao", rating: "1,2" },
];

interface ReviewListFeedProps {
  reviews: TourReviewItem[];
  loadingList: boolean;
  ratingFilter: string;
  verifiedOnly: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  currentUserId: string | null;
  failedAvatars: Record<string, boolean>;
  confirmDeleteId: string | null;
  deletingReviewId: string | null;
  lightboxImage: string | null;
  onApplyFilter: (nextRating: string, nextVerified: boolean) => void;
  onAvatarError: (reviewId: string) => void;
  onStartEdit: (rev: TourReviewItem) => void;
  onRequestDelete: (reviewId: string | null) => void;
  onConfirmDelete: (reviewId: string) => void;
  onLoadMore: () => void;
  onSelectLightbox: (url: string | null) => void;
}

export function ReviewListFeed({
  reviews,
  loadingList,
  ratingFilter,
  verifiedOnly,
  hasMore,
  loadingMore,
  currentUserId,
  failedAvatars,
  confirmDeleteId,
  deletingReviewId,
  lightboxImage,
  onApplyFilter,
  onAvatarError,
  onStartEdit,
  onRequestDelete,
  onConfirmDelete,
  onLoadMore,
  onSelectLightbox,
}: ReviewListFeedProps) {
  return (
    <>
      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {FILTER_PILLS.map((pill) => {
          const active = ratingFilter === pill.rating && !verifiedOnly;
          return (
            <button
              key={pill.label}
              type="button"
              onClick={() => onApplyFilter(pill.rating, false)}
              className={`h-[34px] px-3.5 rounded-full text-[12px] font-semibold border tabular-nums transition-colors ${
                active
                  ? "bg-client-primary text-white border-client-primary"
                  : "bg-white text-ink-muted border-border-strong hover:border-client-primary hover:text-client-primary"
              }`}
            >
              {pill.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onApplyFilter("", !verifiedOnly)}
          className={`h-[34px] px-3.5 rounded-full text-[12px] font-semibold border inline-flex items-center gap-1.5 transition-colors ${
            verifiedOnly
              ? "bg-client-primary text-white border-client-primary"
              : "bg-white text-client-primary border-client-border hover:bg-client-soft"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Đã trải nghiệm tour</span>
        </button>
      </div>

      {/* Reviews Feed */}
      {loadingList ? (
        <div className="py-10 text-center text-[13px] text-ink-muted inline-flex items-center justify-center gap-2 w-full">
          <Loader2 className="w-4 h-4 animate-spin text-client-primary" />
          <span>Đang tải danh sách đánh giá...</span>
        </div>
      ) : reviews.length === 0 ? (
        <div className="py-10 text-center rounded-[10px] border border-dashed border-border-strong text-[13px] text-ink-muted">
          Không có đánh giá nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <ReviewCard
              key={rev.id}
              rev={rev}
              isOwner={Boolean(currentUserId && currentUserId === rev.userId)}
              avatarFailed={Boolean(failedAvatars[rev.id])}
              isConfirmingDelete={confirmDeleteId === rev.id}
              isDeleting={deletingReviewId === rev.id}
              onAvatarError={() => onAvatarError(rev.id)}
              onStartEdit={() => onStartEdit(rev)}
              onRequestDelete={() => onRequestDelete(rev.id)}
              onCancelDelete={() => onRequestDelete(null)}
              onConfirmDelete={() => onConfirmDelete(rev.id)}
              onSelectImage={onSelectLightbox}
            />
          ))}
        </div>
      )}

      {hasMore && !loadingList && (
        <div className="mt-5 text-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="px-5 h-[40px] rounded-[9px] border border-client-primary text-client-primary hover:bg-client-soft text-[13px] font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
          >
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loadingMore ? "Đang tải thêm..." : "Xem thêm đánh giá"}</span>
          </button>
        </div>
      )}

      {lightboxImage && (
        <div
          onClick={() => onSelectLightbox(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Đóng ảnh"
            onClick={() => onSelectLightbox(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Ảnh đánh giá phóng to"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-[12px] object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
}

interface ReviewCardProps {
  rev: TourReviewItem;
  isOwner: boolean;
  avatarFailed: boolean;
  isConfirmingDelete: boolean;
  isDeleting: boolean;
  onAvatarError: () => void;
  onStartEdit: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onSelectImage: (url: string) => void;
}

function ReviewCard({
  rev,
  isOwner,
  avatarFailed,
  isConfirmingDelete,
  isDeleting,
  onAvatarError,
  onStartEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onSelectImage,
}: ReviewCardProps) {
  const sentimentInfo =
    SENTIMENT_BADGE[rev.aiSentiment] ?? SENTIMENT_BADGE.POSITIVE;

  return (
    <article className="rounded-[12px] border border-border-subtle bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-client-soft text-client-primary font-bold flex items-center justify-center shrink-0">
            {rev.user.avatar && !avatarFailed ? (
              <img
                src={rev.user.avatar}
                alt={rev.user.fullName}
                onError={onAvatarError}
                className="w-full h-full object-cover"
              />
            ) : (
              rev.user.fullName.charAt(0).toUpperCase()
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-bold text-ink">
                {rev.user.fullName}
              </span>
              {rev.isVerifiedBooking && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-success-bg border border-status-success-border text-status-success text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Đã trải nghiệm tour</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <div className="flex items-center text-client-star">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < rev.rating ? "fill-client-star" : "text-border-strong"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {formatDateVN(rev.createdAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${sentimentInfo.className}`}
          >
            {sentimentInfo.label}
          </span>
          {isOwner && (
            <>
              <button
                type="button"
                onClick={onStartEdit}
                className="text-[11.5px] font-semibold text-client-primary hover:underline inline-flex items-center gap-1"
              >
                <Edit3 className="w-3 h-3" />
                <span>Sửa</span>
              </button>
              <button
                type="button"
                onClick={onRequestDelete}
                className="text-[11.5px] font-semibold text-status-danger hover:underline inline-flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Xóa</span>
              </button>
            </>
          )}
        </div>
      </div>

      <p className="mt-3 text-[14px] text-ink leading-relaxed whitespace-pre-line">
        {rev.comment}
      </p>

      {Array.isArray(rev.images) && rev.images.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {rev.images.map((imgUrl, idx) => (
            <button
              key={imgUrl}
              type="button"
              onClick={() => onSelectImage(imgUrl)}
              className="w-20 h-20 rounded-[8px] overflow-hidden border border-border-subtle hover:border-client-primary transition-colors"
            >
              <img
                src={imgUrl}
                alt={`Ảnh thực tế ${idx + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {isConfirmingDelete && (
        <div className="mt-3 p-3 rounded-[10px] bg-status-danger-bg border border-status-danger-border flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span className="font-semibold text-status-danger">
            Xác nhận xóa đánh giá này?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onConfirmDelete}
              className="px-3 h-8 rounded-[7px] bg-status-danger text-white font-semibold inline-flex items-center gap-1"
            >
              {isDeleting && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>Xóa ngay</span>
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="px-3 h-8 rounded-[7px] bg-white border border-border-strong text-ink font-semibold"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      {rev.adminReply && (
        <div className="mt-3 ml-2 sm:ml-6 rounded-[10px] bg-client-soft/70 border border-client-border p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[12px] font-bold text-client-primary">
              Phản hồi từ VN.TRAVEL
            </span>
            {rev.repliedAt && (
              <span className="text-[11px] text-ink-muted tabular-nums">
                {formatDateVN(rev.repliedAt)}
              </span>
            )}
          </div>
          <p className="text-[13px] text-ink leading-relaxed whitespace-pre-line">
            {rev.adminReply}
          </p>
        </div>
      )}
    </article>
  );
}
