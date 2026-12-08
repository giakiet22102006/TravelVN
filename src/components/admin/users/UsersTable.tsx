"use client";

import { ChevronLeft, ChevronRight, Eye, Pencil, Trash2 } from "lucide-react";
import type { UserRow, UserStatus } from "./types";

interface UsersTableProps {
  items: UserRow[];
  loading: boolean;
  canEdit: boolean;
  selectedIds: string[];
  onSelectAll: (checked: boolean) => void;
  onToggleSelect: (id: string) => void;
  onView360: (id: string) => void;
  onEdit: (user: UserRow) => void;
  onDelete: (id: string, name: string) => void;
  page: number;
  total: number;
  totalPages: number;
  startRecord: number;
  endRecord: number;
  onPageChange: (nextPage: number) => void;
}

const STATUS_BADGES: Record<UserStatus, { className: string; label: string }> = {
  ACTIVE: {
    className:
      "inline-block px-3 py-1 rounded-md bg-[#CCFBF1] text-[#0F766E] text-xs font-bold",
    label: "Hoạt động",
  },
  INITIAL: {
    className:
      "inline-block px-3 py-1 rounded-md bg-[#FEF3C7] text-[#B45309] text-xs font-bold",
    label: "Khởi tạo",
  },
  INACTIVE: {
    className:
      "inline-block px-3 py-1 rounded-md bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold",
    label: "Tạm dừng",
  },
};

export function UsersTable({
  items,
  loading,
  canEdit,
  selectedIds,
  onSelectAll,
  onToggleSelect,
  onView360,
  onEdit,
  onDelete,
  page,
  total,
  totalPages,
  startRecord,
  endRecord,
  onPageChange,
}: UsersTableProps) {
  const colSpan = canEdit ? 7 : 6;
  const allSelected = items.length > 0 && selectedIds.length === items.length;

  return (
    <>
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              {canEdit && (
                <th className="py-3.5 px-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả người dùng"
                    checked={allSelected}
                    onChange={(e) => onSelectAll(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#4880FF]"
                  />
                </th>
              )}
              <th className="py-3.5 px-3">Họ tên</th>
              <th className="py-3.5 px-2 text-center">Ảnh</th>
              <th className="py-3.5 px-3">Email &amp; SĐT</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">Điểm thưởng</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Trạng thái</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Hành động</th>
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
                  Không có người dùng nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((u) => {
                const badge = STATUS_BADGES[u.status] ?? STATUS_BADGES.INACTIVE;
                return (
                  <tr key={u.id} className="hover:bg-[#F5F6FA]/60">
                    {canEdit && (
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Chọn người dùng ${u.fullName}`}
                          checked={selectedIds.includes(u.id)}
                          onChange={() => onToggleSelect(u.id)}
                          className="w-4 h-4 rounded accent-[#4880FF]"
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => onView360(u.id)}
                        className="font-bold text-[#202224] hover:text-[#4880FF] text-left"
                      >
                        {u.fullName}
                      </button>
                      {u.address && (
                        <div className="text-xs text-[#667479] max-w-[200px] truncate mt-0.5">
                          {u.address}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="w-11 h-11 mx-auto rounded-lg overflow-hidden bg-[#F5F6FA] border border-[#E0E0E0] flex items-center justify-center">
                        {u.avatar ? (
                          <img
                            src={u.avatar}
                            alt={u.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-[#4880FF]">
                            {u.fullName.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs space-y-0.5">
                      <div className="font-semibold text-[#202224]">{u.email}</div>
                      <div className="text-[#606060]">{u.phone || "—"}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums">
                      <div className="font-extrabold text-[#0F766E]">
                        {(u.loyaltyPoints ?? 0).toLocaleString("vi-VN")} điểm
                      </div>
                      <div className="text-[11px] text-[#667479]">
                        Tích lũy: {(u.lifetimePoints ?? 0).toLocaleString("vi-VN")}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={badge.className}>{badge.label}</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => onView360(u.id)}
                          className="p-2 hover:bg-[#4880FF]/10 text-[#4880FF]"
                          title="Hồ sơ Customer 360 & Điểm thưởng"
                          aria-label={`Xem hồ sơ 360 của ${u.fullName}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEdit(u)}
                              className="p-2 border-l border-[#D5D5D5] hover:bg-[#4880FF]/10 text-[#202224] hover:text-[#4880FF]"
                              title="Chỉnh sửa"
                              aria-label={`Chỉnh sửa ${u.fullName}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(u.id, u.fullName)}
                              className="p-2 border-l border-[#D5D5D5] hover:bg-red-50 text-[#B91C1C]"
                              title="Xóa"
                              aria-label={`Xóa ${u.fullName}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#606060] font-semibold">
        <div>
          Hiển thị {startRecord} - {endRecord} của {total}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Trước
          </button>
          <span className="px-2">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            Sau
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}
