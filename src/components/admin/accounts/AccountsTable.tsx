"use client";

import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import type { AdminAccountRow } from "./types";

interface AccountsTableProps {
  items: AdminAccountRow[];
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

export function AccountsTable({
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
}: AccountsTableProps) {
  const colSpan = canBulk ? 9 : 8;

  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[920px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            {canBulk && (
              <th className="py-4 px-4 w-12">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả tài khoản"
                  checked={isAllSelected}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#4880FF]"
                />
              </th>
            )}
            <th className="py-4 px-4">Họ tên</th>
            <th className="py-4 px-4 text-center">Ảnh đại diện</th>
            <th className="py-4 px-4">Email</th>
            <th className="py-4 px-4">Số điện thoại</th>
            <th className="py-4 px-4">Nhóm quyền</th>
            <th className="py-4 px-4">Chức vụ</th>
            <th className="py-4 px-4 text-center">Trạng thái</th>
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
                Không có tài khoản quản trị nào phù hợp.
              </td>
            </tr>
          ) : (
            items.map((acc) => (
              <tr key={acc.id} className="hover:bg-[#F5F6FA]/60">
                {canBulk && (
                  <td className="py-3.5 px-4">
                    <input
                      type="checkbox"
                      aria-label={`Chọn tài khoản ${acc.fullName}`}
                      checked={selectedIds.includes(acc.id)}
                      onChange={() => onToggleOne(acc.id)}
                      className="w-4 h-4 rounded accent-[#4880FF]"
                    />
                  </td>
                )}
                <td className="py-3.5 px-4 font-bold text-[#202224]">
                  {acc.fullName}
                </td>
                <td className="py-3.5 px-4">
                  <div className="w-12 h-12 mx-auto rounded-lg overflow-hidden bg-[#F5F6FA] border border-[#E0E0E0] flex items-center justify-center">
                    {acc.avatar ? (
                      <img
                        src={acc.avatar}
                        alt={acc.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-[#4880FF]">
                        {acc.fullName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-[#202224]">{acc.email}</td>
                <td className="py-3.5 px-4 text-[#606060]">
                  {acc.phone || "-"}
                </td>
                <td className="py-3.5 px-4 font-semibold text-[#1D4ED8]">
                  {acc.role?.name || "Chưa gán"}
                </td>
                <td className="py-3.5 px-4 text-[#606060]">
                  {acc.positionCompany || "-"}
                </td>
                <td className="py-3.5 px-4 text-center">
                  {acc.status === "ACTIVE" ? (
                    <span className="inline-block px-3 py-1 rounded-md bg-[#CCFBF1] text-[#0F766E] text-xs font-bold">
                      Hoạt động
                    </span>
                  ) : acc.status === "INITIAL" ? (
                    <span className="inline-block px-3 py-1 rounded-md bg-[#FEF3C7] text-[#B45309] text-xs font-bold">
                      Khởi tạo
                    </span>
                  ) : (
                    <span className="inline-block px-3 py-1 rounded-md bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold">
                      Tạm dừng
                    </span>
                  )}
                </td>
                {(canEdit || canDelete) && (
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                      {canEdit && (
                        <Link
                          href={`/admin/settings/accounts/edit/${acc.id}`}
                          className="p-2 hover:bg-[#4880FF]/10 text-[#202224] hover:text-[#4880FF]"
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa ${acc.fullName}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(acc.id, acc.fullName)}
                          className={`p-2 hover:bg-red-50 text-[#B91C1C] ${
                            canEdit ? "border-l border-[#D5D5D5]" : ""
                          }`}
                          title="Xóa"
                          aria-label={`Xóa ${acc.fullName}`}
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
