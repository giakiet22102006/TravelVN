"use client";

import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import type { CategoryRow } from "./types";

interface CategoriesTableProps {
  items: CategoryRow[];
  loading: boolean;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  selectedIds: string[];
  isAllSelected: boolean;
  onToggleAll: (checked: boolean) => void;
  onToggleOne: (id: string) => void;
  onDelete: (id: string, name: string) => void;
}

export function CategoriesTable({
  items,
  loading,
  canBulk,
  canEdit,
  canDelete,
  selectedIds,
  isAllSelected,
  onToggleAll,
  onToggleOne,
  onDelete,
}: CategoriesTableProps) {
  const colSpan = canBulk ? 8 : 7;

  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[880px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            {canBulk && (
              <th className="py-4 px-4 w-12">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả danh mục"
                  checked={isAllSelected}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#4880FF]"
                />
              </th>
            )}
            <th className="py-4 px-4">Tên danh mục</th>
            <th className="py-4 px-4 text-center">Ảnh đại diện</th>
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
                Không có danh mục nào phù hợp.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id} className="hover:bg-[#F5F6FA]/60">
                {canBulk && (
                  <td className="py-3.5 px-4">
                    <input
                      type="checkbox"
                      aria-label={`Chọn danh mục ${item.name}`}
                      checked={selectedIds.includes(item.id)}
                      onChange={() => onToggleOne(item.id)}
                      className="w-4 h-4 rounded accent-[#4880FF]"
                    />
                  </td>
                )}
                <td className="py-3.5 px-4">
                  <div className="font-bold text-[#202224]">{item.name}</div>
                  {item.parent && (
                    <div className="text-xs text-[#667479] mt-0.5">
                      Thuộc: {item.parent.name}
                    </div>
                  )}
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
                <td className="py-3.5 px-4 text-xs">
                  <div className="font-bold text-[#202224]">
                    {item.createdBy?.fullName || "Hệ thống"}
                  </div>
                  <div className="text-[#667479]">
                    {formatDateTimeVN(item.createdAt)}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-xs">
                  <div className="font-bold text-[#202224]">
                    {item.updatedBy?.fullName || "Hệ thống"}
                  </div>
                  <div className="text-[#667479]">
                    {formatDateTimeVN(item.updatedAt)}
                  </div>
                </td>
                {(canEdit || canDelete) && (
                  <td className="py-3.5 px-4">
                    <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                      {canEdit && (
                        <Link
                          href={`/admin/categories/edit/${item.id}`}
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
                          onClick={() => onDelete(item.id, item.name)}
                          className={`p-2 hover:bg-red-50 text-[#B91C1C] ${
                            canEdit ? "border-l border-[#D5D5D5]" : ""
                          }`}
                          title="Xóa"
                          aria-label={`Xóa ${item.name}`}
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
