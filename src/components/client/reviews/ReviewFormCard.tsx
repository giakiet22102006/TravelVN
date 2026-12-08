"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Edit3,
  Loader2,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";

const RATING_LABELS: Record<number, string> = {
  1: "Rất tệ",
  2: "Chưa hài lòng",
  3: "Bình thường",
  4: "Hài lòng",
  5: "Tuyệt vời",
};

export interface ExistingViewerReview {
  id: string;
  rating: number;
  comment: string;
  images: string[];
}

interface ReviewFormCardProps {
  tourSlug: string;
  currentUser: { id: string; fullName: string } | null;
  isVerifiedBooking: boolean;
  existingReview: ExistingViewerReview | null;
  editingReviewId: string | null;
  ratingInput: number;
  hoverRating: number;
  commentInput: string;
  reviewImages: string[];
  uploadingImage: boolean;
  submitting: boolean;
  feedback: { type: "success" | "error"; text: string } | null;
  onSetRatingInput: (val: number) => void;
  onSetHoverRating: (val: number) => void;
  onSetCommentInput: (val: string) => void;
  onUploadImage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: (url: string) => void;
  onStartEdit: (target: ExistingViewerReview) => void;
  onCancelEdit: () => void;
  onRequestDelete: (id: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ReviewFormCard({
  tourSlug,
  currentUser,
  isVerifiedBooking,
  existingReview,
  editingReviewId,
  ratingInput,
  hoverRating,
  commentInput,
  reviewImages,
  uploadingImage,
  submitting,
  feedback,
  onSetRatingInput,
  onSetHoverRating,
  onSetCommentInput,
  onUploadImage,
  onRemoveImage,
  onStartEdit,
  onCancelEdit,
  onRequestDelete,
  onSubmit,
}: ReviewFormCardProps) {
  const activeStars = hoverRating || ratingInput;

  return (
    <div
      id="tour-review-form"
      className="rounded-[12px] border border-border-subtle bg-surface-page p-4 sm:p-5 mb-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-[16px] font-bold text-ink">
          {editingReviewId
            ? "Chỉnh sửa đánh giá của bạn"
            : "Viết đánh giá & bình luận của bạn"}
        </h3>
        <span className="text-[12px] text-client-primary inline-flex items-center gap-1 font-medium">
          <ShieldCheck className="w-4 h-4" />
          <span>AI kiểm duyệt văn minh • Hiển thị ngay</span>
        </span>
      </div>

      {!currentUser ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] bg-white border border-border-subtle p-4">
          <div>
            <p className="text-[14px] font-semibold text-ink">
              Đăng nhập để chia sẻ cảm nhận về tour
            </p>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Hỗ trợ đăng nhập nhanh 1 chạm bằng Google hoặc tài khoản khách
              hàng VN.TRAVEL.
            </p>
          </div>
          <Link
            href={`/login?next=${encodeURIComponent(`/tours/${tourSlug}#tour-reviews`)}`}
            className="shrink-0 h-[40px] px-5 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold inline-flex items-center justify-center transition-colors"
          >
            Đăng nhập ngay
          </Link>
        </div>
      ) : existingReview && !editingReviewId ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] bg-white border border-client-border p-4">
          <div>
            <p className="text-[14px] font-semibold text-ink">
              Bạn đã đánh giá hành trình này ({existingReview.rating}★)
            </p>
            <p className="text-[12.5px] text-ink-muted mt-0.5 line-clamp-2">
              {existingReview.comment}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onStartEdit(existingReview)}
              className="h-[38px] px-4 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Sửa đánh giá</span>
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(existingReview.id)}
              className="h-[38px] px-3.5 rounded-[8px] border border-status-danger text-status-danger hover:bg-status-danger-bg text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-ink-muted">
                Chọn mức hài lòng:
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Chấm ${star} sao`}
                    onMouseEnter={() => onSetHoverRating(star)}
                    onMouseLeave={() => onSetHoverRating(0)}
                    onClick={() => onSetRatingInput(star)}
                    className="p-0.5 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= activeStars
                          ? "fill-client-star text-client-star"
                          : "text-border-strong"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="text-[13px] font-bold text-client-primary">
                {RATING_LABELS[activeStars]}
              </span>
            </div>

            {isVerifiedBooking && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-status-success-bg border border-status-success-border text-status-success text-[12px] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Bạn đã đặt tour này (Huy hiệu xác thực)</span>
              </span>
            )}
          </div>

          <textarea
            rows={3}
            value={commentInput}
            onChange={(e) => onSetCommentInput(e.target.value)}
            placeholder="Chia sẻ trải nghiệm về lịch trình, hướng dẫn viên, khách sạn, bữa ăn... (tối thiểu 10 ký tự)"
            maxLength={1500}
            className="w-full rounded-[10px] border border-border-strong bg-white px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
          />

          {/* Photo attachments (max 4) */}
          <div className="flex flex-wrap items-center gap-2.5">
            {reviewImages.map((url, idx) => (
              <div
                key={url}
                className="relative w-16 h-16 rounded-[8px] overflow-hidden border border-border-strong bg-white"
              >
                <img
                  src={url}
                  alt={`Ảnh đánh giá ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Gỡ ảnh"
                  onClick={() => onRemoveImage(url)}
                  className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {reviewImages.length < 4 && (
              <label className="h-16 px-3.5 rounded-[8px] border border-dashed border-border-strong bg-white hover:border-client-primary text-[12px] text-ink-muted hover:text-client-primary font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                {uploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                <span>
                  {uploadingImage
                    ? "Đang tải..."
                    : `Thêm ảnh (${reviewImages.length}/4)`}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingImage}
                  onChange={onUploadImage}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-[8px] px-3.5 py-2.5 text-[13px] font-medium flex items-start gap-2 ${
                feedback.type === "success"
                  ? "bg-status-success-bg text-status-success border border-status-success-border"
                  : "bg-status-danger-bg text-status-danger border border-status-danger-border"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-ink-muted">
              Đang bình luận với tên:{" "}
              <strong className="text-ink">{currentUser.fullName}</strong>
            </span>
            <div className="flex items-center gap-2">
              {editingReviewId && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="h-[40px] px-4 rounded-[8px] border border-border-strong bg-white text-ink text-[13px] font-semibold"
                >
                  Hủy sửa
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || uploadingImage}
                className="h-[40px] px-5 rounded-[8px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-60 text-white text-[13px] font-semibold inline-flex items-center gap-2 transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang kiểm duyệt &amp; lưu...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {editingReviewId ? "Lưu Thay Đổi" : "Gửi Đánh Giá Ngay"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
