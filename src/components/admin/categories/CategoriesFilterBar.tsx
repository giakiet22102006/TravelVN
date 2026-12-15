"use client";

import Link from "next/link";
import { Filter, Plus, RotateCcw, Search } from "lucide-react";
import type { CreatorOption } from "./types";

interface CategoriesFilterBarProps {
  status: string;
  createdById: string;
  startDate: string;
  endDate: string;
  search: string;
  creators: CreatorOption[];
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canCreate: boolean;
  bulkAction: string;
  selectedCount: number;
  bulkLoading: boolean;
  onStatusChange: (val: string) => void;
  onCreatedByChange: (val: string) => void;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onResetFilters: () => void;
  onBulkActionChange: (val: string) => void;
  onBulkApply: () => void;
}

export function CategoriesFilterBar({
  status,
  createdById,
  startDate,
  endDate,
  search,
  creators,
  canBulk,
  canEdit,
  canDelete,
  canCreate,
  bulkAction,
  selectedCount,
  bulkLoading,
  onStatusChange,
  onCreatedByChange,
  onStartDateChange,
  onEndDateChange,
  onSearchChange,
  onResetFilters,
  onBulkActionChange,
  onBulkApply,
}: CategoriesFilterBarProps) {
  return (
    <>
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo trạng thái"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Trạng thái</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="INACTIVE">Tạm dừng</option>
        </select>

        <select
          aria-label="Lọc theo người tạo"
          value={createdById}
          onChange={(e) => onCreatedByChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Người tạo</option>
          {creators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.fullName}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <input
            aria-label="Từ ngày"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
          <span className="text-sm text-[#667479]">-</span>
          <input
            aria-label="Đến ngày"
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
        </div>

        <button
          type="button"
          onClick={onResetFilters}
          className="h-10 px-3 rounded-lg text-sm font-bold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Xóa bộ lọc
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {canBulk && (
            <div className="flex items-center bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden">
              <select
                aria-label="Hành động hàng loạt"
                value={bulkAction}
                onChange={(e) => onBulkActionChange(e.target.value)}
                className="h-11 px-4 text-sm font-semibold bg-white focus:outline-none"
              >
                <option value="">-- Hành động --</option>
                {canEdit && <option value="ACTIVE">Hoạt động</option>}
                {canEdit && <option value="INACTIVE">Tạm dừng</option>}
                {canDelete && <option value="DELETE">Xóa</option>}
              </select>
              <button
                type="button"
                onClick={onBulkApply}
                disabled={!bulkAction || selectedCount === 0 || bulkLoading}
                className="h-11 px-4 border-l border-[#E0E0E0] text-sm font-bold text-[#B91C1C] hover:bg-red-50 disabled:opacity-40"
              >
                {bulkLoading ? "Đang xử lý..." : "Áp dụng"}
              </button>
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-[#667479] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm kiếm danh mục..."
              className="h-11 w-64 sm:w-72 pl-10 pr-4 rounded-[14px] bg-white border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#4880FF]"
            />
          </div>
        </div>

        {canCreate && (
          <Link
            href="/admin/categories/create"
            className="h-11 px-5 rounded-[14px] bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tạo mới
          </Link>
        )}
      </div>
    </>
  );
}
