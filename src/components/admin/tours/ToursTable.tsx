"use client";

import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import type { TourRow } from "./types";

interface ToursTableProps {
  items: TourRow[];
  loading: boolean;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  selectedIds: string[];
  isAllSelected: boolean;
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string) => void;
  onSoftDelete: (id: string, name: string) => void;
}

export function ToursTable({
  items,
  loading,
  canBulk,
  canEdit,
  canDelete,
  selectedIds,
  isAllSelected,
  onToggleAll,
  onToggleOne,
  onSoftDelete,
}: ToursTableProps) {
  const colSpan = canBulk ? 10 : 9;

  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[1050px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            {canBulk && (
              <th className="py-4 px-4 w-12">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả tour"
                  checked={isAllSelected}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#4880FF]"
                />
              </th>
            )}
            <th className="py-4 px-4">Tên tour</th>
            <th className="py-4 px-4 text-center">Ảnh đại diện</th>
            <th className="py-4 px-4">Giá</th>
            <th className="py-4 px-4">Còn lại</th>
            <th className="py-4 px-4 text-center">Vị trí</th>
            <th className="py-4 px-4 text-center">Trạng thái</th>
            <th className="py-4 px-4">Tạo bởi</th>
            <th className="py-4 px-4">Cập nhật bởi</th>
            {(canEdit || canDelete) && (
              <th className="py-4 px-4 text-center">Hành động</th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E0E0E0] text-sm">
          {loading ? (
            <tr>
              <td colSpan={colSpan} className="py-10 text-center text-[#667479]">
                Đang tải dữ liệu...
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={colSpan} className="py-10 text-center text-[#667479]">
                Không tìm thấy tour nào phù hợp.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id} className="hover:bg-[#F5F6FA]/60">
                {canBulk && (
                  <td className="py-3.5 px-4">
                    <input
                      type="checkbox"
                      aria-label={`Chọn tour ${item.name}`}
                      checked={selectedIds.includes(item.id)}
                      onChange={() => onToggleOne(item.id)}
                      className="w-4 h-4 rounded accent-[#4880FF]"
                    />
                  </td>
                )}
                <td className="py-3.5 px-4 max-w-[230px]">
                  <div className="font-bold text-[#202224] line-clamp-2">
                    {item.name}
                  </div>
                  <div className="text-xs text-[#667479] mt-0.5">
                    Mã: {item.code} • {item.category?.name || "Chưa phân loại"}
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
                <td className="py-3.5 px-4 text-center">
                  {item.status === "ACTIVE" ? (
                    <span className="inline-block px-3 py-1 rounded-md bg-[#CCFBF1] text-[#0F766E] text-xs font-bold">
                      Hoạt động
                    </span>
                  ) : (
                    <span className="inline-block px-3 py-1 rounded-md bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold">
                      Tạm dừng
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                  <div className="font-bold text-[#202224]">
                    {item.createdBy?.fullName || "Hệ thống"}
                  </div>
                  <div className="text-[#667479]">
                    {formatDateTimeVN(item.createdAt)}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                  <div className="font-bold text-[#202224]">
                    {item.updatedBy?.fullName || "Hệ thống"}
                  </div>
                  <div className="text-[#667479]">
                    {formatDateTimeVN(item.updatedAt)}
                  </div>
                </td>
                {(canEdit || canDelete) && (
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                      {canEdit && (
                        <Link
                          href={`/admin/tours/edit/${item.id}`}
                          className="p-2 hover:bg-[#4880FF]/10 text-[#202224] hover:text-[#4880FF]"
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa ${item.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onSoftDelete(item.id, item.name)}
                          className={`p-2 hover:bg-red-50 text-[#B91C1C] ${
                            canEdit ? "border-l border-[#D5D5D5]" : ""
                          }`}
                          title="Chuyển vào thùng rác"
                          aria-label={`Chuyển ${item.name} vào thùng rác`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
