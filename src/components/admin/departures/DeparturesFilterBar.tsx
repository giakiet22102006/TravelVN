"use client";

import { Filter, RotateCcw, Search } from "lucide-react";

interface DeparturesFilterBarProps {
  fromDate: string;
  toDate: string;
  departureLocation: string;
  search: string;
  locations: string[];
  onFromDateChange: (val: string) => void;
  onToDateChange: (val: string) => void;
  onLocationChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onResetFilters: () => void;
}

export function DeparturesFilterBar({
  fromDate,
  toDate,
  departureLocation,
  search,
  locations,
  onFromDateChange,
  onToDateChange,
  onLocationChange,
  onSearchChange,
  onResetFilters,
}: DeparturesFilterBarProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
        <Filter className="w-4 h-4" />
        <span>Bộ lọc</span>
      </div>

      <div className="flex items-center gap-2">
        <input
          aria-label="Khởi hành từ ngày"
          type="date"
          value={fromDate}
          onChange={(e) => onFromDateChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
        />
        <span className="text-sm text-[#667479]">-</span>
        <input
          aria-label="Khởi hành đến ngày"
          type="date"
          value={toDate}
          onChange={(e) => onToDateChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
        />
      </div>

      <select
        aria-label="Lọc theo điểm khởi hành"
        value={departureLocation}
        onChange={(e) => onLocationChange(e.target.value)}
        className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
      >
        <option value="">Tất cả điểm khởi hành</option>
        {locations.map((loc) => (
          <option key={loc} value={loc}>
            {loc}
          </option>
        ))}
      </select>

      <div className="relative">
        <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm mã đoàn, tên tour, hãng bay..."
          className="h-10 w-64 pl-9 pr-3 rounded-lg border border-[#D5D5D5] text-sm focus:outline-none focus:border-[#4880FF]"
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
  );
}
