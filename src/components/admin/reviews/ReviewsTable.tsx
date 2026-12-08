"use client";

import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareReply,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import type { AdminReviewRow } from "./types";

interface ReviewsTableProps {
  items: AdminReviewRow[];
  loading: boolean;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  selectedIds: string[];
  togglingId: string | null;
  regeneratingId: string | null;
  page: number;
  totalPages: number;
  onSelectAll: (checked: boolean) => void;
  onToggleSelect: (id: string, checked: boolean) => void;
  onOpenReply: (item: AdminReviewRow) => void;
  onToggleStatus: (item: AdminReviewRow) => void;
  onRegenerateSummary: (tourId: string, tourName: string) => void;
  onDelete: (item: AdminReviewRow) => void;
  onPageChange: (nextPage: number) => void;
}

export function ReviewsTable({
  items,
  loading,
  canBulk,
  canEdit,
  canDelete,
  selectedIds,
  togglingId,
  regeneratingId,
  page,
  totalPages,
  onSelectAll,
  onToggleSelect,
  onOpenReply,
  onToggleStatus,
  onRegenerateSummary,
  onDelete,
  onPageChange,
}: ReviewsTableProps) {
  const colSpan = canBulk ? 6 : 5;
  const allSelected = items.length > 0 && selectedIds.length === items.length;

  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[920px]">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-bold text-[#202224] uppercase">
              {canBulk && (
                <th className="py-3.5 px-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả đánh giá"
                    checked={allSelected}
                    onChange={(e) => onSelectAll(e.target.checked)}
                  />
                </th>
              )}
              <th className="py-3.5 px-4">Khách hàng</th>
              <th className="py-3.5 px-4">Tour</th>
              <th className="py-3.5 px-4">Đánh giá &amp; Nội dung</th>
              <th className="py-3.5 px-4">Trạng thái</th>
              {(canEdit || canDelete) && (
                <th className="py-3.5 px-4">Thao tác</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEAEA] text-sm">
            {loading ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="py-10 text-center text-[#667479]"
                >
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="py-10 text-center text-[#667479]"
                >
                  Chưa có đánh giá nào khớp bộ lọc.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <ReviewTableRow
                  key={item.id}
                  item={item}
                  canBulk={canBulk}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  selected={selectedIds.includes(item.id)}
                  toggling={togglingId === item.id}
                  regenerating={regeneratingId === item.tourId}
                  onToggleSelect={(checked) => onToggleSelect(item.id, checked)}
                  onOpenReply={() => onOpenReply(item)}
                  onToggleStatus={() => onToggleStatus(item)}
                  onRegenerateSummary={() =>
                    onRegenerateSummary(item.tourId, item.tour.name)
                  }
                  onDelete={() => onDelete(item)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-[#E0E0E0] flex items-center justify-between text-sm">
          <span className="text-[#667479]">
            Trang {page} / {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Trang trước"
              disabled={page <= 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="p-2 rounded-lg border border-[#D5D5D5] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Trang sau"
              disabled={page >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              className="p-2 rounded-lg border border-[#D5D5D5] disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface ReviewTableRowProps {
  item: AdminReviewRow;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  selected: boolean;
  toggling: boolean;
  regenerating: boolean;
  onToggleSelect: (checked: boolean) => void;
  onOpenReply: () => void;
  onToggleStatus: () => void;
  onRegenerateSummary: () => void;
  onDelete: () => void;
}

function ReviewTableRow({
  item,
  canBulk,
  canEdit,
  canDelete,
  selected,
  toggling,
  regenerating,
  onToggleSelect,
  onOpenReply,
  onToggleStatus,
  onRegenerateSummary,
  onDelete,
}: ReviewTableRowProps) {
  const isActive = item.status === "ACTIVE";

  return (
    <tr className="hover:bg-[#F9FAFB] align-top">
      {canBulk && (
        <td className="py-3.5 px-4">
          <input
            type="checkbox"
            aria-label={`Chọn đánh giá của ${item.user.fullName}`}
            checked={selected}
            onChange={(e) => onToggleSelect(e.target.checked)}
          />
        </td>
      )}

      <td className="py-3.5 px-4 max-w-[200px]">
        <div className="font-bold text-[#202224]">{item.user.fullName}</div>
        <div className="text-xs text-[#667479] truncate">{item.user.email}</div>
        {item.isVerifiedBooking && (
          <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E] text-[11px] font-semibold">
            <CheckCircle2 className="w-3 h-3" />
            Đã đặt tour
          </span>
        )}
      </td>

      <td className="py-3.5 px-4 max-w-[210px]">
        <Link
          href={`/tours/${item.tour.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#4880FF] hover:underline line-clamp-2"
        >
          {item.tour.name}
        </Link>
        <div className="text-xs text-[#667479] mt-0.5">{item.tour.code}</div>
      </td>

      <td className="py-3.5 px-4 max-w-[360px]">
        <div className="flex items-center gap-2 mb-1">
          <div className="flex items-center text-[#FFB800]">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`w-3.5 h-3.5 ${
                  i < item.rating ? "fill-[#FFB800]" : "text-[#D4D8DD]"
                }`}
              />
            ))}
          </div>
          <span className="text-[11px] text-[#667479]">
            {formatDateTimeVN(item.createdAt)}
          </span>
        </div>
        <p className="text-sm text-[#202224] whitespace-pre-line">
          {item.comment}
        </p>
        {item.adminReply && (
          <div className="mt-2 p-2.5 rounded-lg bg-[#F4F7FF] border border-[#DCE5FF] text-xs text-[#202224]">
            <strong className="text-[#4880FF]">Phản hồi VN.TRAVEL:</strong>{" "}
            {item.adminReply}
          </div>
        )}
      </td>

      <td className="py-3.5 px-4">
        <span
          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${
            isActive
              ? "bg-[#CCFBF1] text-[#0F766E]"
              : "bg-[#FEE2E2] text-[#B91C1C]"
          }`}
        >
          {isActive ? "Hiển thị" : "Đang ẩn"}
        </span>
      </td>

      {(canEdit || canDelete) && (
        <td className="py-3.5 px-4">
          <div className="flex items-center gap-1.5">
            {canEdit && (
              <>
                <button
                  type="button"
                  title="Trả lời khách hàng"
                  aria-label={`Trả lời đánh giá của ${item.user.fullName}`}
                  onClick={onOpenReply}
                  className="p-2 rounded-lg border border-[#D5D5D5] text-[#4880FF] hover:bg-blue-50"
                >
                  <MessageSquareReply className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={toggling}
                  title={isActive ? "Ẩn bình luận" : "Hiển thị bình luận"}
                  aria-label={
                    isActive
                      ? `Ẩn bình luận của ${item.user.fullName}`
                      : `Hiển thị bình luận của ${item.user.fullName}`
                  }
                  onClick={onToggleStatus}
                  className="p-2 rounded-lg border border-[#D5D5D5] text-[#202224] hover:bg-slate-100 disabled:opacity-50"
                >
                  {toggling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isActive ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={regenerating}
                  title="Làm mới Tóm tắt AI của tour này"
                  aria-label={`Làm mới Tóm tắt AI của tour ${item.tour.name}`}
                  onClick={onRegenerateSummary}
                  className="p-2 rounded-lg border border-[#D5D5D5] text-[#4502C7] hover:bg-purple-50 disabled:opacity-50"
                >
                  {regenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </button>
              </>
            )}

            {canDelete && (
              <button
                type="button"
                title="Xóa đánh giá"
                aria-label={`Xóa đánh giá của ${item.user.fullName}`}
                onClick={onDelete}
                className="p-2 rounded-lg border border-[#D5D5D5] text-[#B91C1C] hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </td>
      )}
    </tr>
  );
}
