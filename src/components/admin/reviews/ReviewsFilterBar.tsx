"use client";

import { Filter, RotateCcw, Search } from "lucide-react";

interface ReviewsFilterBarProps {
  ratingFilter: string;
  statusFilter: string;
  search: string;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  bulkAction: string;
  bulkLoading: boolean;
  selectedCount: number;
  startRecord: number;
  endRecord: number;
  total: number;
  onRatingFilterChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onResetFilters: () => void;
  onBulkActionChange: (val: string) => void;
  onBulkApply: () => void;
}

export function ReviewsFilterBar({
  ratingFilter,
  statusFilter,
  search,
  canBulk,
  canEdit,
  canDelete,
  bulkAction,
  bulkLoading,
  selectedCount,
  startRecord,
  endRecord,
  total,
  onRatingFilterChange,
  onStatusFilterChange,
  onSearchChange,
  onResetFilters,
  onBulkActionChange,
  onBulkApply,
}: ReviewsFilterBarProps) {
  return (
    <>
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo số sao"
          value={ratingFilter}
          onChange={(e) => onRatingFilterChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm bg-white"
        >
          <option value="">Tất cả số sao</option>
          <option value="5">5 Sao</option>
          <option value="4">4 Sao</option>
          <option value="3">3 Sao</option>
          <option value="2">2 Sao</option>
          <option value="1">1 Sao</option>
        </select>

        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm bg-white"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang hiển thị</option>
          <option value="INACTIVE">Đã ẩn</option>
        </select>

        <button
          type="button"
          onClick={onResetFilters}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm font-semibold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Xóa bộ lọc</span>
        </button>

        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tên khách, nội dung, mã/tên tour..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center justify-between gap-3">
        {canBulk ? (
          <div className="flex items-center gap-2">
            <select
              aria-label="Hành động hàng loạt"
              value={bulkAction}
              onChange={(e) => onBulkActionChange(e.target.value)}
              className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm bg-white"
            >
              <option value="">-- Hành động --</option>
              {canEdit && <option value="ACTIVE">Hiển thị bình luận</option>}
              {canEdit && <option value="INACTIVE">Ẩn bình luận</option>}
              {canDelete && <option value="DELETE">Xóa vĩnh viễn</option>}
            </select>
            <button
              type="button"
              onClick={onBulkApply}
              disabled={!bulkAction || selectedCount === 0 || bulkLoading}
              className="h-10 px-4 rounded-lg bg-[#4880FF] hover:bg-[#3a6ee8] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {bulkLoading ? "Đang xử lý..." : `Áp dụng (${selectedCount})`}
            </button>
          </div>
        ) : (
          <div />
        )}

        <span className="text-sm text-[#667479]">
          Hiển thị {startRecord} - {endRecord} / {total} đánh giá
        </span>
      </div>
    </>
  );
}
