"use client";

import React from "react";
import { Loader2, X } from "lucide-react";
import type { AdminReviewRow } from "./types";

interface ReviewReplyModalProps {
  item: AdminReviewRow | null;
  replyDraft: string;
  saving: boolean;
  onChangeDraft: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function ReviewReplyModal({
  item,
  replyDraft,
  saving,
  onChangeDraft,
  onSubmit,
  onClose,
}: ReviewReplyModalProps) {
  if (!item) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reply-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-2xl p-6 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="reply-modal-title"
            className="text-lg font-bold text-[#202224]"
          >
            Phản hồi đánh giá của {item.user.fullName}
          </h2>
          <button
            type="button"
            disabled={saving}
            aria-label="Đóng"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#667479] hover:bg-[#F5F6FA] hover:text-[#202224] disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-3 rounded-xl bg-[#F5F6FA] text-sm text-[#565656]">
          &ldquo;{item.comment}&rdquo;
        </div>
        <textarea
          rows={4}
          value={replyDraft}
          onChange={(e) => onChangeDraft(e.target.value)}
          placeholder="Nhập phản hồi chính thức từ VN.TRAVEL (để trống nếu muốn xóa phản hồi)..."
          className="w-full rounded-xl border border-[#D5D5D5] p-3 text-sm focus:outline-none focus:border-[#4880FF]"
        />
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-10 px-4 rounded-lg border border-[#D5D5D5] text-sm font-semibold disabled:opacity-40"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-lg bg-[#4880FF] hover:bg-[#3a6ee8] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saving ? "Đang lưu..." : "Lưu phản hồi"}
          </button>
        </div>
      </form>
    </div>
  );
}
