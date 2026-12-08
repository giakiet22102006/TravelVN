"use client";

import { Loader2, X } from "lucide-react";
import { ImageUploadBox } from "@/components/admin/ImageUploadBox";
import type { UserEditFormValues, UserStatus } from "./types";

interface UserEditModalProps {
  open: boolean;
  values: UserEditFormValues;
  saving: boolean;
  error: string;
  onChange: (patch: Partial<UserEditFormValues>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function UserEditModal({
  open,
  values,
  saving,
  error,
  onChange,
  onSubmit,
  onClose,
}: UserEditModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-[14px] border border-[#E0E0E0] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-3">
          <h2
            id="user-modal-title"
            className="text-xl font-bold text-[#202224]"
          >
            Chỉnh sửa người dùng
          </h2>
          <button
            type="button"
            disabled={saving}
            aria-label="Đóng"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#F5F6FA] disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="user-modal-fullname"
                className="block text-sm font-semibold text-[#606060] mb-1.5"
              >
                Họ tên <span className="text-red-500">*</span>
              </label>
              <input
                id="user-modal-fullname"
                type="text"
                required
                value={values.fullName}
                onChange={(e) => onChange({ fullName: e.target.value })}
                className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="user-modal-email"
                className="block text-sm font-semibold text-[#606060] mb-1.5"
              >
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="user-modal-email"
                type="email"
                required
                value={values.email}
                onChange={(e) => onChange({ email: e.target.value })}
                className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="user-modal-phone"
                className="block text-sm font-semibold text-[#606060] mb-1.5"
              >
                Số điện thoại
              </label>
              <input
                id="user-modal-phone"
                type="text"
                value={values.phone}
                onChange={(e) => onChange({ phone: e.target.value })}
                className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="user-modal-status"
                className="block text-sm font-semibold text-[#606060] mb-1.5"
              >
                Trạng thái
              </label>
              <select
                id="user-modal-status"
                value={values.status}
                onChange={(e) =>
                  onChange({ status: e.target.value as UserStatus })
                }
                className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
              >
                <option value="ACTIVE">Hoạt động</option>
                <option value="INITIAL">Khởi tạo</option>
                <option value="INACTIVE">Tạm dừng</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="user-modal-address"
              className="block text-sm font-semibold text-[#606060] mb-1.5"
            >
              Địa chỉ
            </label>
            <input
              id="user-modal-address"
              type="text"
              value={values.address}
              onChange={(e) => onChange({ address: e.target.value })}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
            />
          </div>

          <ImageUploadBox
            label="Ảnh đại diện"
            value={values.avatar}
            onChange={(avatar) => onChange({ avatar })}
          />

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-11 px-5 rounded-xl border border-[#D5D5D5] text-sm font-semibold hover:bg-[#F5F6FA] disabled:opacity-40"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-7 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Cập nhật
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
