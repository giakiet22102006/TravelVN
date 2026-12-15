"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface AdminPaginationProps {
  page: number;
  totalPages: number;
  startRecord: number;
  endRecord: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}

export function AdminPagination({
  page,
  totalPages,
  startRecord,
  endRecord,
  total,
  onPrev,
  onNext,
}: AdminPaginationProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#606060] font-semibold">
      <div>
        Hiển thị {startRecord} - {endRecord} của {total}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={onPrev}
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
          onClick={onNext}
          className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
        >
          Sau
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
