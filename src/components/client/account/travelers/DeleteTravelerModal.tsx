"use client";

import React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import type { SavedTravelerItem } from "@/types/ota";

interface DeleteTravelerModalProps {
  traveler: SavedTravelerItem;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: (traveler: SavedTravelerItem) => void;
}

export function DeleteTravelerModal({
  traveler,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteTravelerModalProps) {
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-traveler-dialog-title"
        className="w-full max-w-md bg-white rounded-[16px] p-6 shadow-2xl border border-subtle space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-status-danger-bg text-status-danger flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3
              id="delete-traveler-dialog-title"
              className="text-[17px] font-bold text-ink"
            >
              Xóa hành khách {traveler.fullName}?
            </h3>
            <p className="text-[13px] text-ink-muted mt-1">
              Thông tin hành khách này sẽ bị xóa khỏi Sổ hành khách nhưng không
              ảnh hưởng đến các đơn hàng đã đặt trước đó.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] border border-strong hover:bg-surface-muted text-[13px] font-semibold text-ink transition-colors"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onConfirm(traveler)}
            className="px-4 py-2 rounded-[8px] bg-status-danger hover:bg-status-danger/90 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Xác nhận xóa</span>
          </button>
        </div>
      </div>
    </div>
  );
}
