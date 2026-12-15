"use client";

import React from "react";
import { Loader2, X } from "lucide-react";
import type { SavedTravelerItem } from "@/types/ota";
import type { TravelerFormState } from "./types";

interface TravelerFormModalProps {
  editingTraveler: SavedTravelerItem | null;
  form: TravelerFormState;
  setForm: React.Dispatch<React.SetStateAction<TravelerFormState>>;
  formError: string;
  submitting: boolean;
  todayVN: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function TravelerFormModal({
  editingTraveler,
  form,
  setForm,
  formError,
  submitting,
  todayVN,
  onClose,
  onSubmit,
}: TravelerFormModalProps) {
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="traveler-dialog-title"
        className="w-full max-w-lg bg-white rounded-[16px] p-6 shadow-2xl border border-subtle space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-subtle">
          <h3
            id="traveler-dialog-title"
            className="text-[18px] font-bold text-ink"
          >
            {editingTraveler
              ? "Cập nhật thông tin hành khách"
              : "Thêm hành khách mới"}
          </h3>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3 rounded-[10px] text-[13px] font-medium bg-status-danger-bg text-status-danger border border-status-danger-border"
          >
            {formError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="traveler-fullName"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Họ và tên <span className="text-status-danger">*</span>
            </label>
            <input
              id="traveler-fullName"
              type="text"
              required
              maxLength={100}
              aria-invalid={Boolean(formError)}
              value={form.fullName}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, fullName: e.target.value }))
              }
              placeholder="Nguyễn Văn A"
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="traveler-gender"
                className="block text-[13px] font-semibold text-ink mb-1.5"
              >
                Giới tính <span className="text-status-danger">*</span>
              </label>
              <select
                id="traveler-gender"
                value={form.gender}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    gender: e.target.value as SavedTravelerItem["gender"],
                  }))
                }
                className="w-full h-[42px] px-3 rounded-[8px] border border-strong bg-white text-[14px] text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              >
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
                <option value="OTHER">Khác</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="traveler-birthDate"
                className="block text-[13px] font-semibold text-ink mb-1.5"
              >
                Ngày sinh <span className="text-status-danger">*</span>
              </label>
              <input
                id="traveler-birthDate"
                type="date"
                required
                min="1900-01-01"
                max={todayVN}
                value={form.birthDate}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    birthDate: e.target.value,
                  }))
                }
                className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink tabular-nums focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>

            <div>
              <label
                htmlFor="traveler-defaultTier"
                className="block text-[13px] font-semibold text-ink mb-1.5"
              >
                Nhóm hành khách <span className="text-status-danger">*</span>
              </label>
              <select
                id="traveler-defaultTier"
                value={form.defaultTier}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultTier: e.target
                      .value as SavedTravelerItem["defaultTier"],
                  }))
                }
                className="w-full h-[42px] px-3 rounded-[8px] border border-strong bg-white text-[14px] text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              >
                <option value="ADULT">Người lớn</option>
                <option value="CHILD">Trẻ em</option>
                <option value="BABY">Em bé</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="traveler-relationship"
                className="block text-[13px] font-semibold text-ink mb-1.5"
              >
                Quan hệ (tùy chọn)
              </label>
              <input
                id="traveler-relationship"
                type="text"
                maxLength={50}
                value={form.relationship}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    relationship: e.target.value,
                  }))
                }
                placeholder="Bản thân, Vợ/Chồng, Con..."
                className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="traveler-documentNumber"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Số CCCD / Hộ chiếu (tùy chọn)
            </label>
            <input
              id="traveler-documentNumber"
              type="text"
              maxLength={30}
              value={form.documentNumber}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  documentNumber: e.target.value,
                }))
              }
              placeholder="Tối đa 30 ký tự"
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink tabular-nums placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-[8px] border border-strong hover:bg-surface-muted text-[13px] font-semibold text-ink transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {editingTraveler ? "Lưu thay đổi" : "Thêm hành khách"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
