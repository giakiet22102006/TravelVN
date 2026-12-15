"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { NewsFilterBar } from "@/components/admin/news/NewsFilterBar";
import { NewsTable } from "@/components/admin/news/NewsTable";
import type { AdminNewsRow } from "@/components/admin/news/types";

export default function AdminNewsPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("news_view");
  const canCreate = hasPermission("news_create");
  const canEdit = hasPermission("news_edit");
  const canDelete = hasPermission("news_delete");

  const [items, setItems] = useState<AdminNewsRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [patchingKey, setPatchingKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmItem, setConfirmItem] = useState<AdminNewsRow | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (categoryFilter) params.set("category", categoryFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/news?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách bài viết");
        return;
      }
      const nextItems = data.items || [];
      const nextTotal = data.total || 0;
      const nextTotalPages = Math.max(1, Math.ceil(nextTotal / limit));
      if (nextItems.length === 0 && nextTotal > 0 && page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }
      setItems(nextItems);
      setTotal(nextTotal);
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, categoryFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    fetchNews();
  }, [canView, fetchNews]);

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Quản lý tin tức" />
    );
  }

  async function quickPatch(
    item: AdminNewsRow,
    payload: { status?: "ACTIVE" | "INACTIVE"; featured?: boolean },
    msg: string,
    keySuffix: string
  ) {
    if (patchingKey) return;
    setError("");
    setPatchingKey(`${item.id}:${keySuffix}`);
    try {
      const res = await fetch(`/api/admin/news/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể cập nhật bài viết");
        return;
      }
      setNotice(msg);
      fetchNews();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setPatchingKey(null);
    }
  }

  async function executeDelete() {
    if (!confirmItem) return;
    setConfirmLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/news/${confirmItem.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể xóa bài viết");
        return;
      }
      setNotice(`Đã xóa bài viết "${confirmItem.title}"`);
      fetchNews();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setConfirmLoading(false);
      setConfirmItem(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#202224]">
            Quản lý tin tức &amp; cẩm nang
          </h1>
          <p className="text-sm text-[#606060] mt-0.5">
            Quản lý bài viết hiển thị trên Trang chủ &amp; chuyên trang Tin Tức
            ({total} bài)
          </p>
        </div>

        {canCreate && (
          <Link
            href="/admin/news/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#4880FF] hover:bg-[#3a6ee8] text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Viết bài mới
          </Link>
        )}
      </div>

      {notice && (
        <div className="rounded-[10px] bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-700 flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-xs font-bold underline"
          >
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-[10px] bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700 font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="text-xs font-bold underline"
          >
            Đóng
          </button>
        </div>
      )}

      <NewsFilterBar
        search={search}
        categoryFilter={categoryFilter}
        statusFilter={statusFilter}
        onSearchChange={setSearch}
        onCategoryChange={(v) => {
          setCategoryFilter(v);
          setPage(1);
        }}
        onStatusChange={(v) => {
          setStatusFilter(v);
          setPage(1);
        }}
        onReset={() => {
          setCategoryFilter("");
          setStatusFilter("");
          setSearch("");
          setDebouncedSearch("");
          setPage(1);
        }}
      />

      <NewsTable
        items={items}
        loading={loading}
        canEdit={canEdit}
        canDelete={canDelete}
        patchingKey={patchingKey}
        page={page}
        totalPages={totalPages}
        onQuickPatch={quickPatch}
        onDelete={setConfirmItem}
        onPrevPage={() => setPage((p) => p - 1)}
        onNextPage={() => setPage((p) => p + 1)}
      />

      <ConfirmModal
        open={Boolean(confirmItem)}
        title="Xác nhận xóa bài viết"
        description={
          confirmItem
            ? `Bạn có chắc muốn xóa bài viết "${confirmItem.title}"?`
            : ""
        }
        confirmLabel="Xóa bài viết"
        loading={confirmLoading}
        onConfirm={executeDelete}
        onCancel={() => setConfirmItem(null)}
      />
    </div>
  );
}
