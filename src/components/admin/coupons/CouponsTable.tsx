"use client";

import { Loader2, Pencil, Power, Trash2 } from "lucide-react";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import type { CouponRow } from "./types";

interface CouponsTableProps {
  items: CouponRow[];
  loading: boolean;
  canEdit: boolean;
  canDelete: boolean;
  togglingId: string | null;
  onToggleActive: (coupon: CouponRow) => void;
  onEdit: (coupon: CouponRow) => void;
  onDelete: (coupon: CouponRow) => void;
}

export function CouponsTable({
  items,
  loading,
  canEdit,
  canDelete,
  togglingId,
  onToggleActive,
  onEdit,
  onDelete,
}: CouponsTableProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[920px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            <th className="py-4 px-4">Mã &amp; Chương trình</th>
            <th className="py-4 px-3">Mức giảm</th>
            <th className="py-4 px-3">Điều kiện áp dụng</th>
            <th className="py-4 px-3">Lượt sử dụng</th>
            <th className="py-4 px-3">Thời hạn</th>
            <th className="py-4 px-3 text-center">Trạng thái</th>
            {(canEdit || canDelete) && (
              <th className="py-4 px-4 text-right">Hành động</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E0E0E0] text-sm">
          {loading ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[#667479]">
                Đang tải mã giảm giá...
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[#667479]">
                Chưa có mã giảm giá nào.
              </td>
            </tr>
          ) : (
            items.map((c) => (
              <CouponTableRow
                key={c.id}
                coupon={c}
                canEdit={canEdit}
                canDelete={canDelete}
                toggling={togglingId === c.id}
                onToggleActive={() => onToggleActive(c)}
                onEdit={() => onEdit(c)}
                onDelete={() => onDelete(c)}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

interface CouponTableRowProps {
  coupon: CouponRow;
  canEdit: boolean;
  canDelete: boolean;
  toggling: boolean;
  onToggleActive: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function CouponRowActions({
  coupon: c,
  canEdit,
  canDelete,
  toggling,
  onToggleActive,
  onEdit,
  onDelete,
}: Omit<CouponTableRowProps, "coupon"> & { coupon: CouponRow }) {
  return (
    <td className="py-3.5 px-4 text-right whitespace-nowrap">
      <div className="inline-flex items-center gap-1.5">
        {canEdit && (
          <>
            <button
              type="button"
              disabled={toggling}
              onClick={onToggleActive}
              title={c.active ? "Tạm dừng mã" : "Kích hoạt mã"}
              className="p-2 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] text-[#606060] hover:text-[#4880FF] disabled:opacity-50"
            >
              {toggling ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Power className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onEdit}
              title="Chỉnh sửa"
              className="p-2 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] text-[#202224] hover:text-[#4880FF]"
            >
              <Pencil className="w-4 h-4" />
            </button>
          </>
        )}
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            title="Xóa mã"
            className="p-2 rounded-lg border border-[#FECACA] bg-[#FAFBFD] hover:bg-red-50 text-[#B91C1C]"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </td>
  );
}

function CouponTableRow({
  coupon: c,
  canEdit,
  canDelete,
  toggling,
  onToggleActive,
  onEdit,
  onDelete,
}: CouponTableRowProps) {
  const usagePct =
    c.usageLimit && c.usageLimit > 0
      ? Math.min(100, Math.round((c.usedCount / c.usageLimit) * 100))
      : 0;

  return (
    <tr className="hover:bg-[#F5F6FA]/60 align-top">
      <td className="py-3.5 px-4">
        <div className="font-mono font-extrabold text-[#4880FF]">{c.code}</div>
        <div className="text-xs font-bold text-[#202224] mt-0.5">{c.title}</div>
        {c.description && (
          <div className="text-[11px] text-[#606060] line-clamp-2 max-w-[240px] mt-0.5">
            {c.description}
          </div>
        )}
      </td>
      <td className="py-3.5 px-3 text-xs tabular-nums">
        <div className="font-extrabold text-[#B91C1C]">
          {c.discountType === "PERCENT"
            ? `Giảm ${c.value}%`
            : `Giảm ${formatCurrencyVND(c.value)}`}
        </div>
        <div className="text-[#606060] mt-0.5">
          Tối đa: {formatCurrencyVND(c.maxDiscountVND)}
        </div>
      </td>
      <td className="py-3.5 px-3 text-xs space-y-1 text-[#606060]">
        <div>
          Đơn tối thiểu:{" "}
          <strong className="text-[#202224]">
            {c.minOrderVND > 0 ? formatCurrencyVND(c.minOrderVND) : "Không"}
          </strong>
        </div>
        <div className="flex flex-wrap gap-1">
          {c.memberOnly && (
            <span className="px-2 py-0.5 rounded bg-[#EAF2FF] text-[#1D4ED8] text-[10px] font-bold">
              Chỉ thành viên
            </span>
          )}
          {c.minTier && (
            <span className="px-2 py-0.5 rounded bg-amber-100 text-[#B45309] text-[10px] font-bold">
              Hạng {c.minTier}+
            </span>
          )}
        </div>
      </td>
      <td className="py-3.5 px-3 text-xs tabular-nums min-w-[130px]">
        <div className="font-bold text-[#202224]">
          {c.usedCount} / {c.usageLimit ?? "∞"}
        </div>
        {c.usageLimit && (
          <div className="w-full h-1.5 rounded-full bg-[#EAECEE] overflow-hidden mt-1.5">
            <div
              className={`h-full rounded-full ${
                usagePct >= 90 ? "bg-[#EA0234]" : "bg-[#4880FF]"
              }`}
              style={{ width: `${usagePct}%` }}
            />
          </div>
        )}
      </td>
      <td className="py-3.5 px-3 text-xs text-[#606060] tabular-nums whitespace-nowrap">
        <div>Từ: {c.startsAt ? formatDateVN(c.startsAt) : "Ngay"}</div>
        <div>Đến: {c.expiresAt ? formatDateVN(c.expiresAt) : "Vô hạn"}</div>
      </td>
      <td className="py-3.5 px-3 text-center">
        <span
          className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
            c.active
              ? "bg-[#CCFBF1] text-[#0F766E]"
              : "bg-[#FEE2E2] text-[#B91C1C]"
          }`}
        >
          {c.active ? "Hoạt động" : "Tạm dừng"}
        </span>
      </td>
      {(canEdit || canDelete) && (
        <CouponRowActions
          coupon={c}
          canEdit={canEdit}
          canDelete={canDelete}
          toggling={toggling}
          onToggleActive={onToggleActive}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}
    </tr>
  );
}
