"use client";

import { ContactType } from "@prisma/client";
import { Filter, RotateCcw, Search } from "lucide-react";

interface ContactsFilterBarProps {
  typeCounts: Record<string, number>;
  typeFilter: string;
  statusFilter: string;
  startDate: string;
  endDate: string;
  search: string;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  bulkAction: string;
  bulkLoading: boolean;
  selectedCount: number;
  onTypeFilterChange: (val: string) => void;
  onStatusFilterChange: (val: string) => void;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onResetFilters: () => void;
  onBulkActionChange: (val: string) => void;
  onBulkApply: () => void;
}

export function ContactsFilterBar({
  typeCounts,
  typeFilter,
  statusFilter,
  startDate,
  endDate,
  search,
  canBulk,
  canEdit,
  canDelete,
  bulkAction,
  bulkLoading,
  selectedCount,
  onTypeFilterChange,
  onStatusFilterChange,
  onStartDateChange,
  onEndDateChange,
  onSearchChange,
  onResetFilters,
  onBulkActionChange,
  onBulkApply,
}: ContactsFilterBarProps) {
  const allCount =
    (typeCounts.TOUR_INQUIRY || 0) +
    (typeCounts.CALLBACK || 0) +
    (typeCounts.NEWSLETTER || 0);

  const typeTabs = [
    { value: "", label: `Tất cả (${allCount})` },
    {
      value: ContactType.TOUR_INQUIRY,
      label: `Tư vấn tour (${typeCounts.TOUR_INQUIRY || 0})`,
    },
    {
      value: ContactType.CALLBACK,
      label: `Gọi lại (${typeCounts.CALLBACK || 0})`,
    },
    {
      value: ContactType.NEWSLETTER,
      label: `Bản tin (${typeCounts.NEWSLETTER || 0})`,
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {typeTabs.map((tab) => (
          <button
            key={tab.value || "ALL"}
            type="button"
            onClick={() => onTypeFilterChange(tab.value)}
            className={`h-10 px-4 rounded-xl text-sm font-bold border transition-colors ${
              typeFilter === tab.value
                ? "bg-[#4880FF] text-white border-[#4880FF]"
                : "bg-white text-[#202224] border-[#E0E0E0] hover:border-[#4880FF]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="NEW">Chưa xử lý</option>
          <option value="PROCESSED">Đã liên hệ</option>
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
              {canEdit && (
                <option value="MARK_PROCESSED">Đánh dấu đã liên hệ</option>
              )}
              {canEdit && <option value="MARK_NEW">Chuyển chưa xử lý</option>}
              {canDelete && <option value="DELETE">Xóa</option>}
            </select>
            <button
              type="button"
              onClick={onBulkApply}
              disabled={!bulkAction || selectedCount === 0 || bulkLoading}
              className="h-11 px-4 border-l border-[#E0E0E0] text-sm font-bold text-[#4880FF] hover:bg-[#4880FF]/10 disabled:opacity-40"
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
            placeholder="Tìm họ tên, SĐT, email, tour..."
            className="h-11 w-72 sm:w-80 pl-10 pr-4 rounded-[14px] bg-white border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#4880FF]"
          />
        </div>
      </div>
    </>
  );
}
