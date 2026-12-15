"use client";

import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import type { TrashTourRow } from "./types";

interface ToursTrashTableProps {
  items: TrashTourRow[];
  loading: boolean;
  selectedIds: string[];
  isAllSelected: boolean;
  restoringId: string | null;
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string) => void;
  onRestore: (id: string, name: string) => void;
  onPermanentDelete: (id: string, name: string) => void;
}

export function ToursTrashTable({
  items,
  loading,
  selectedIds,
  isAllSelected,
  restoringId,
  onToggleAll,
  onToggleOne,
  onRestore,
  onPermanentDelete,
}: ToursTrashTableProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[920px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            <th className="py-4 px-4 w-12">
              <input
                type="checkbox"
                aria-label="Chọn tất cả tour trong thùng rác"
                checked={isAllSelected}
                onChange={(e) => onToggleAll(e.target.checked)}
                className="w-4 h-4 rounded accent-[#4880FF]"
              />
            </th>
            <th className="py-4 px-4">Tên tour</th>
            <th className="py-4 px-4 text-center">Ảnh đại diện</th>
            <th className="py-4 px-4">Giá</th>
            <th className="py-4 px-4">Còn lại</th>
            <th className="py-4 px-4 text-center">Vị trí</th>
            <th className="py-4 px-4">Xóa bởi</th>
            <th className="py-4 px-4 text-center">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E0E0E0] text-sm">
          {loading ? (
            <tr>
              <td colSpan={8} className="py-10 text-center text-[#667479]">
                Đang tải dữ liệu...
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-10 text-center text-[#667479]">
                Thùng rác đang trống.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id} className="hover:bg-[#F5F6FA]/60">
                <td className="py-3.5 px-4">
                  <input
                    type="checkbox"
                    aria-label={`Chọn tour ${item.name}`}
                    checked={selectedIds.includes(item.id)}
                    onChange={() => onToggleOne(item.id)}
                    className="w-4 h-4 rounded accent-[#4880FF]"
                  />
                </td>
                <td className="py-3.5 px-4 max-w-[230px]">
                  <div className="font-bold text-[#202224] line-clamp-2">
                    {item.name}
                  </div>
                  <div className="text-xs text-[#667479] mt-0.5">
                    Mã: {item.code}
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="w-14 h-14 mx-auto rounded-lg overflow-hidden bg-[#F5F6FA] border border-[#E0E0E0] flex items-center justify-center">
                    {item.avatar ? (
                      <img
                        src={item.avatar}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-[#667479]">No img</span>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-xs space-y-0.5 whitespace-nowrap">
                  <div>NL: {formatCurrencyVND(item.priceNewAdult)}</div>
                  <div>TE: {formatCurrencyVND(item.priceNewChild)}</div>
                  <div>EB: {formatCurrencyVND(item.priceNewBaby)}</div>
                </td>
                <td className="py-3.5 px-4 text-xs space-y-0.5 whitespace-nowrap">
                  <div>NL: {item.stockAdult}</div>
                  <div>TE: {item.stockChild}</div>
                  <div>EB: {item.stockBaby}</div>
                </td>
                <td className="py-3.5 px-4 text-center font-semibold">
                  {item.position}
                </td>
                <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                  <div className="font-bold text-[#202224]">
                    {item.deletedBy?.fullName || "Hệ thống"}
                  </div>
                  <div className="text-[#667479]">
                    {formatDateTimeVN(item.deletedAt)}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-center">
                  <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                    <button
                      type="button"
                      disabled={restoringId === item.id}
                      onClick={() => onRestore(item.id, item.name)}
                      className="p-2 hover:bg-emerald-50 text-[#0F766E] disabled:opacity-50"
                      title="Khôi phục"
                      aria-label={`Khôi phục ${item.name}`}
                    >
                      {restoringId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPermanentDelete(item.id, item.name)}
                      className="p-2 border-l border-[#D5D5D5] hover:bg-red-50 text-[#B91C1C]"
                      title="Xóa vĩnh viễn"
                      aria-label={`Xóa vĩnh viễn ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
