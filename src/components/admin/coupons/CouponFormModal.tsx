"use client";

import React from "react";
import { CouponDiscountType } from "@prisma/client";
import { Loader2, X } from "lucide-react";
import type { CouponFormState } from "./types";

interface CouponFormModalProps {
  open: boolean;
  editingId: string | null;
  form: CouponFormState;
  formError: string;
  saving: boolean;
  onChange: (next: CouponFormState) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function CouponFormModal({
  open,
  editingId,
  form,
  formError,
  saving,
  onChange,
  onSubmit,
  onClose,
}: CouponFormModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E0E0E0] shadow-xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-3">
          <h2 className="text-lg font-bold text-[#202224]">
            {editingId ? `Sửa mã giảm giá ${form.code}` : "Tạo mã giảm giá mới"}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 font-medium">
            {formError}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Mã giảm giá <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) =>
                  onChange({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="VD: HE2026"
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm font-mono uppercase focus:bg-white focus:outline-none focus:border-[#4880FF]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Tên chương trình <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => onChange({ ...form, title: e.target.value })}
                placeholder="VD: Ưu đãi du lịch Hè 2026"
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:bg-white focus:outline-none focus:border-[#4880FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Loại giảm giá
              </label>
              <select
                value={form.discountType}
                onChange={(e) =>
                  onChange({
                    ...form,
                    discountType: e.target.value as CouponDiscountType,
                  })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              >
                <option value="FIXED">Số tiền cố định (VNĐ)</option>
                <option value="PERCENT">Phần trăm (%)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Giá trị giảm ({form.discountType === "PERCENT" ? "%" : "VNĐ"})
              </label>
              <input
                type="number"
                min={1}
                max={form.discountType === "PERCENT" ? 100 : undefined}
                required
                value={form.value}
                onChange={(e) =>
                  onChange({ ...form, value: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Giảm tối đa (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.maxDiscountVND}
                onChange={(e) =>
                  onChange({ ...form, maxDiscountVND: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Đơn tối thiểu (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                value={form.minOrderVND}
                onChange={(e) =>
                  onChange({ ...form, minOrderVND: Number(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Giới hạn tổng lượt dùng (để trống = không giới hạn)
              </label>
              <input
                type="number"
                min={1}
                value={form.usageLimit}
                onChange={(e) =>
                  onChange({ ...form, usageLimit: e.target.value })
                }
                placeholder="VD: 100"
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Hạng thành viên tối thiểu
              </label>
              <select
                value={form.minTier}
                onChange={(e) => onChange({ ...form, minTier: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              >
                <option value="">Không yêu cầu hạng</option>
                <option value="BRONZE">Đồng (BRONZE)</option>
                <option value="SILVER">Bạc (SILVER)</option>
                <option value="GOLD">Vàng (GOLD)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Ngày bắt đầu
              </label>
              <input
                type="date"
                value={form.startsAt}
                onChange={(e) =>
                  onChange({ ...form, startsAt: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#606060] mb-1">
                Ngày hết hạn
              </label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) =>
                  onChange({ ...form, expiresAt: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#606060] mb-1">
              Mô tả điều kiện
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) =>
                onChange({ ...form, description: e.target.value })
              }
              className="w-full p-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-sm font-medium text-[#202224]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) =>
                  onChange({ ...form, active: e.target.checked })
                }
                className="w-4 h-4 accent-[#4880FF]"
              />
              <span>Đang kích hoạt</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.memberOnly}
                onChange={(e) =>
                  onChange({ ...form, memberOnly: e.target.checked })
                }
                className="w-4 h-4 accent-[#4880FF]"
              />
              <span>Chỉ dành cho thành viên đăng nhập</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.allowPaidOrderBypass}
                onChange={(e) =>
                  onChange({ ...form, allowPaidOrderBypass: e.target.checked })
                }
                className="w-4 h-4 accent-[#4880FF]"
              />
              <span>Khách đã có đơn PAID được miễn yêu cầu hạng</span>
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-[#D5D5D5] text-sm font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-6 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingId ? "Lưu cập nhật" : "Tạo mã"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
