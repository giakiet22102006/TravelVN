"use client";

import { RotateCcw, Search } from "lucide-react";
import { NEWS_CATEGORIES } from "./types";

interface NewsFilterBarProps {
  search: string;
  categoryFilter: string;
  statusFilter: string;
  onSearchChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onReset: () => void;
}

export function NewsFilterBar({
  search,
  categoryFilter,
  statusFilter,
  onSearchChange,
  onCategoryChange,
  onStatusChange,
  onReset,
}: NewsFilterBarProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3 shadow-sm">
      <div className="relative flex-1 min-w-[220px]">
        <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo tiêu đề, điểm đến..."
          className="w-full h-[40px] pl-9 pr-3 rounded-[8px] border border-[#D5D5D5] text-sm focus:outline-none focus:border-[#4880FF]"
        />
      </div>

      <select
        aria-label="Lọc theo chuyên mục"
        value={categoryFilter}
        onChange={(e) => onCategoryChange(e.target.value)}
        className="h-[40px] px-3 rounded-[8px] border border-[#D5D5D5] text-sm bg-white focus:outline-none focus:border-[#4880FF]"
      >
        <option value="">Tất cả chuyên mục</option>
        {NEWS_CATEGORIES.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>

      <select
        aria-label="Lọc theo trạng thái"
        value={statusFilter}
        onChange={(e) => onStatusChange(e.target.value)}
        className="h-[40px] px-3 rounded-[8px] border border-[#D5D5D5] text-sm bg-white focus:outline-none focus:border-[#4880FF]"
      >
        <option value="">Tất cả trạng thái</option>
        <option value="ACTIVE">Đang hiển thị</option>
        <option value="INACTIVE">Đang ẩn</option>
      </select>

      <button
        type="button"
        onClick={onReset}
        className="h-[40px] px-3.5 rounded-[8px] border border-[#D5D5D5] text-sm font-medium text-[#606060] hover:bg-[#F5F6FA] inline-flex items-center gap-1.5"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Đặt lại
      </button>
    </div>
  );
}
