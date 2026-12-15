"use client";

import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Sparkles,
  Trash2,
} from "lucide-react";
import { formatDateVN } from "@/lib/format";
import type { AdminNewsRow } from "./types";

interface NewsTableProps {
  items: AdminNewsRow[];
  loading: boolean;
  canEdit: boolean;
  canDelete: boolean;
  patchingKey: string | null;
  page: number;
  totalPages: number;
  onQuickPatch: (
    item: AdminNewsRow,
    payload: { status?: "ACTIVE" | "INACTIVE"; featured?: boolean },
    msg: string,
    keySuffix: string
  ) => void;
  onDelete: (item: AdminNewsRow) => void;
  onPrevPage: () => void;
  onNextPage: () => void;
}

function NewsFeaturedCell({
  item,
  canEdit,
  patchingKey,
  onQuickPatch,
}: {
  item: AdminNewsRow;
  canEdit: boolean;
  patchingKey: string | null;
  onQuickPatch: NewsTableProps["onQuickPatch"];
}) {
  const featuredBadgeClass = item.featured
    ? "bg-[#FEF3C7] text-[#B45309]"
    : "bg-gray-100 text-gray-600";
  const featuredLabel = item.featured ? "Nổi bật" : "Thường";
  const isPatching = patchingKey === `${item.id}:featured`;

  if (!canEdit) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${featuredBadgeClass}`}
      >
        <Sparkles className="w-3 h-3" />
        {featuredLabel}
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={isPatching}
      onClick={() =>
        onQuickPatch(
          item,
          { featured: !item.featured },
          item.featured
            ? "Đã bỏ ghim bài viết nổi bật"
            : "Đã ghim làm bài viết nổi bật!",
          "featured"
        )
      }
      title="Bật/tắt bài nổi bật"
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-colors disabled:opacity-50 ${featuredBadgeClass} ${
        item.featured ? "" : "hover:bg-gray-200"
      }`}
    >
      {isPatching ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Sparkles className="w-3 h-3" />
      )}
      {featuredLabel}
    </button>
  );
}

function NewsStatusCell({
  item,
  canEdit,
  patchingKey,
  onQuickPatch,
}: {
  item: AdminNewsRow;
  canEdit: boolean;
  patchingKey: string | null;
  onQuickPatch: NewsTableProps["onQuickPatch"];
}) {
  const isActive = item.status === "ACTIVE";
  const badgeClass = isActive
    ? "bg-[#CCFBF1] text-[#0F766E]"
    : "bg-gray-100 text-gray-700";
  const label = isActive ? "Hiển thị" : "Tạm ẩn";

  if (!canEdit) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass}`}
      >
        {isActive ? (
          <Eye className="w-3 h-3" />
        ) : (
          <EyeOff className="w-3 h-3" />
        )}
        {label}
      </span>
    );
  }

  const isPatching = patchingKey === `${item.id}:status`;
  return (
    <button
      type="button"
      disabled={isPatching}
      onClick={() =>
        onQuickPatch(
          item,
          { status: isActive ? "INACTIVE" : "ACTIVE" },
          isActive ? "Đã tạm ẩn bài viết" : "Đã bật hiển thị bài viết",
          "status"
        )
      }
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold disabled:opacity-50 ${badgeClass}`}
    >
      {isPatching ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : isActive ? (
        <Eye className="w-3 h-3" />
      ) : (
        <EyeOff className="w-3 h-3" />
      )}
      {label}
    </button>
  );
}

export function NewsTable({
  items,
  loading,
  canEdit,
  canDelete,
  patchingKey,
  page,
  totalPages,
  onQuickPatch,
  onDelete,
  onPrevPage,
  onNextPage,
}: NewsTableProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-bold uppercase text-[#606060]">
              <th className="py-3.5 px-4">Bài viết</th>
              <th className="py-3.5 px-4">Chuyên mục</th>
              <th className="py-3.5 px-4 text-center">Nổi bật</th>
              <th className="py-3.5 px-4 text-center">Lượt xem</th>
              <th className="py-3.5 px-4">Ngày đăng</th>
              <th className="py-3.5 px-4">Trạng thái</th>
              <th className="py-3.5 px-4 text-right">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F0] text-sm">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[#667479]">
                  Đang tải danh sách bài viết...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[#667479]">
                  Chưa có bài viết nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-[#FAFAFA]">
                  <td className="py-3.5 px-4 max-w-[340px]">
                    <div className="flex items-center gap-3">
                      {item.avatar ? (
                        <img
                          src={item.avatar}
                          alt={item.title}
                          className="w-16 h-11 rounded-lg object-cover shrink-0 border border-[#E0E0E0]"
                        />
                      ) : (
                        <div className="w-16 h-11 rounded-lg bg-[#F5F6FA] border border-[#E0E0E0] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-[#202224] line-clamp-2 leading-snug">
                          {item.title}
                        </p>
                        {item.relatedDestination && (
                          <span className="text-xs text-[#4880FF]">
                            Tour gợi ý: {item.relatedDestination}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap text-[#606060]">
                    <span className="px-2.5 py-1 rounded-full bg-[#F5F6FA] text-xs font-semibold">
                      {item.category}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <NewsFeaturedCell
                      item={item}
                      canEdit={canEdit}
                      patchingKey={patchingKey}
                      onQuickPatch={onQuickPatch}
                    />
                  </td>

                  <td className="py-3.5 px-4 text-center font-medium text-[#202224]">
                    {item.views.toLocaleString("vi-VN")}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap text-[#606060]">
                    {formatDateVN(item.publishedAt)}
                  </td>

                  <td className="py-3.5 px-4">
                    <NewsStatusCell
                      item={item}
                      canEdit={canEdit}
                      patchingKey={patchingKey}
                      onQuickPatch={onQuickPatch}
                    />
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/news/${item.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Xem trang công khai"
                        aria-label={`Xem bài viết công khai ${item.title}`}
                        className="p-2 rounded-lg border border-[#E0E0E0] text-[#606060] hover:text-[#4880FF] hover:border-[#4880FF]"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                      {canEdit && (
                        <Link
                          href={`/admin/news/edit/${item.id}`}
                          title="Chỉnh sửa"
                          aria-label={`Chỉnh sửa ${item.title}`}
                          className="p-2 rounded-lg border border-[#E0E0E0] text-[#606060] hover:text-[#4880FF] hover:border-[#4880FF]"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(item)}
                          title="Xóa bài viết"
                          aria-label={`Xóa bài viết ${item.title}`}
                          className="p-2 rounded-lg border border-[#E0E0E0] text-[#606060] hover:text-[#B91C1C] hover:border-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-[#E0E0E0] flex items-center justify-between text-sm">
          <span className="text-[#606060]">
            Trang {page} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Trang trước"
              disabled={page <= 1}
              onClick={onPrevPage}
              className="p-2 rounded-lg border border-[#D5D5D5] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Trang sau"
              disabled={page >= totalPages}
              onClick={onNextPage}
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
