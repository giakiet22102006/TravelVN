"use client";

import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { TourCard, type TourCardData } from "@/components/client/TourCard";

interface TourResultsGridProps {
  tours: TourCardData[];
  total: number;
  urlPage: number;
  effectivePage: number;
  totalPages: number;
  loading: boolean;
  fetchError: string | null;
  onGoFirstPage: () => void;
  onRetry: () => void;
  onResetFilter: () => void;
}

export function TourResultsGrid({
  tours,
  total,
  urlPage,
  effectivePage,
  totalPages,
  loading,
  fetchError,
  onGoFirstPage,
  onRetry,
  onResetFilter,
}: TourResultsGridProps) {
  return (
    <>
      {total > 0 && urlPage > totalPages && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-status-warn-bg border border-status-warn-border px-4 py-2.5 text-[13px] text-status-warn tabular-nums">
          <span>
            Trang <strong>{urlPage}</strong> vượt quá tổng số{" "}
            <strong>{totalPages}</strong> trang hiện có — đang hiển thị trang{" "}
            {effectivePage}.
          </span>
          <button
            type="button"
            onClick={onGoFirstPage}
            className="font-bold text-client-primary hover:underline whitespace-nowrap"
          >
            Về trang 1
          </button>
        </div>
      )}

      {/* Slim Zero-Flicker Loading Bar when updating existing results */}
      {loading && tours.length > 0 && (
        <div
          aria-label="Đang cập nhật danh sách tour"
          className="mb-3 h-0.5 w-full rounded-full bg-client-soft overflow-hidden"
        >
          <div className="h-full w-1/2 bg-client-primary animate-pulse rounded-full" />
        </div>
      )}

      {/* Tour Grid */}
      {loading && tours.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="rounded-[12px] bg-white border border-border-subtle overflow-hidden animate-pulse flex flex-col"
            >
              <div className="aspect-[16/10] w-full bg-surface-muted" />
              <div className="p-4 space-y-3 flex-1">
                <div className="h-4 bg-surface-muted rounded w-5/6" />
                <div className="h-4 bg-surface-muted rounded w-2/3" />
                <div className="h-5 bg-surface-muted rounded w-1/2 mt-1" />
                <div className="space-y-1.5 pt-1">
                  <div className="h-3 bg-surface-page rounded w-3/4" />
                  <div className="h-3 bg-surface-page rounded w-2/3" />
                  <div className="h-3 bg-surface-page rounded w-1/2" />
                </div>
                <div className="pt-3 flex items-center justify-between">
                  <div className="h-3.5 bg-surface-muted rounded w-24" />
                  <div className="h-6 bg-surface-muted rounded w-8" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : fetchError ? (
        <div className="bg-white rounded-[12px] border border-status-danger-border p-10 text-center shadow-sm">
          <AlertCircle className="w-10 h-10 mx-auto text-status-danger mb-3" />
          <p className="text-[16px] font-bold text-ink">
            Đã có sự cố tải dữ liệu
          </p>
          <p className="text-[13px] text-ink-muted mt-1.5">{fetchError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[8px] bg-client-primary text-white text-[14px] font-semibold hover:bg-client-primary-hover transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : tours.length === 0 ? (
        <div className="bg-white rounded-[12px] border border-border-subtle p-12 text-center shadow-sm">
          <p className="text-[16px] font-bold text-ink">
            Không tìm thấy tour phù hợp với bộ lọc hiện tại
          </p>
          <p className="text-[13px] text-ink-muted mt-1.5">
            Bạn vui lòng nới rộng khoảng giá, thay đổi ngày khởi hành hoặc đặt
            lại bộ lọc để xem thêm các hành trình phù hợp.
          </p>
          <button
            type="button"
            onClick={onResetFilter}
            className="mt-5 px-5 py-2.5 rounded-[8px] bg-client-primary text-white text-[14px] font-semibold hover:bg-client-primary-hover transition-colors"
          >
            Xem Tất Cả Tour
          </button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 transition-opacity duration-200 ${
            loading ? "opacity-60 pointer-events-none" : "opacity-100"
          }`}
        >
          {tours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
      )}
    </>
  );
}
