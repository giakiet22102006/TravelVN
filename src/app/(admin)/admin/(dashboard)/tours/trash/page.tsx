"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { AdminListAlerts } from "@/components/admin/AdminListAlerts";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { useAdminSelection } from "@/components/admin/hooks/useAdminSelection";
import { useAdminBulkAction } from "@/components/admin/hooks/useAdminBulkAction";
import { ToursTrashTable } from "@/components/admin/tours/ToursTrashTable";
import type { TrashTourRow } from "@/components/admin/tours/types";

export default function AdminToursTrashPage() {
  const { hasPermission } = useAdminPermissions();
  const canTrash = hasPermission("tour_trash");

  const [items, setItems] = useState<TrashTourRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const {
    selectedIds,
    isAllSelected,
    toggleAll,
    toggleOne,
    clearSelection,
  } = useAdminSelection(items);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchTrash = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        deleted: "true",
        page: String(page),
        limit: String(limit),
      });
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/tours?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách thùng rác");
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
      clearSelection();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, clearSelection]);

  const deletePermanentEndpoint = useCallback(
    (id: string) => `/api/admin/tours/${id}/permanent`,
    []
  );

  const {
    bulkAction,
    setBulkAction,
    bulkLoading,
    confirmState,
    setConfirmState,
    confirmLoading,
    requestDeleteOne,
    handleBulkApply,
    executeConfirm,
  } = useAdminBulkAction({
    selectedIds,
    bulkEndpoint: "/api/admin/tours/bulk",
    confirmBulkAction: "PERMANENT_DELETE",
    deleteOneEndpoint: deletePermanentEndpoint,
    defaultDeleteError: "Không thể xóa vĩnh viễn tour",
    onSuccess: setNotice,
    onError: setError,
    onAfterMutation: fetchTrash,
  });

  useEffect(() => {
    if (!canTrash) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    fetchTrash();
  }, [canTrash, fetchTrash]);

  if (forbidden) {
    return (
      <AdminForbiddenCard
        title="Bạn không có quyền truy cập Thùng rác tour"
        backHref="/admin/tours"
        backLabel="Quay lại quản lý tour"
      />
    );
  }

  async function handleRestore(id: string, name: string) {
    if (restoringId) return;
    setError("");
    setRestoringId(id);
    try {
      const res = await fetch(`/api/admin/tours/${id}/restore`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Lỗi khôi phục tour");
        return;
      }
      setNotice(`Đã khôi phục "${name}"`);
      fetchTrash();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setRestoringId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          Thùng rác tour
        </h1>
        <Link
          href="/admin/tours"
          className="h-10 px-4 rounded-xl bg-white border border-[#D5D5D5] hover:border-[#4880FF] text-sm font-bold text-[#4880FF] inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách
        </Link>
      </div>

      <AdminListAlerts
        notice={notice}
        error={error}
        onClearNotice={() => setNotice("")}
        onClearError={() => setError("")}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden">
            <select
              aria-label="Hành động hàng loạt"
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value)}
              className="h-11 px-4 text-sm font-semibold bg-white focus:outline-none"
            >
              <option value="">-- Hành động --</option>
              <option value="RESTORE">Khôi phục</option>
              <option value="PERMANENT_DELETE">Xóa vĩnh viễn</option>
            </select>
            <button
              type="button"
              onClick={handleBulkApply}
              disabled={!bulkAction || selectedIds.length === 0 || bulkLoading}
              className="h-11 px-4 border-l border-[#E0E0E0] text-sm font-bold text-[#B91C1C] hover:bg-red-50 disabled:opacity-40"
            >
              {bulkLoading ? "Đang xử lý..." : "Áp dụng"}
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#667479] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm tour trong thùng rác..."
              className="h-11 w-64 sm:w-72 pl-10 pr-4 rounded-[14px] bg-white border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#4880FF]"
            />
          </div>
        </div>
      </div>

      <ToursTrashTable
        items={items}
        loading={loading}
        selectedIds={selectedIds}
        isAllSelected={isAllSelected}
        restoringId={restoringId}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onRestore={handleRestore}
        onPermanentDelete={requestDeleteOne}
      />

      <AdminPagination
        page={page}
        totalPages={totalPages}
        startRecord={startRecord}
        endRecord={endRecord}
        total={total}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title="Xác nhận xóa vĩnh viễn"
        description={
          confirmState?.kind === "one"
            ? `CẢNH BÁO: Xóa vĩnh viễn "${confirmState.name}" khỏi database? Hành động này không thể hoàn tác.`
            : confirmState?.kind === "bulk"
              ? `CẢNH BÁO: Xóa vĩnh viễn ${confirmState.count} tour đã chọn? Hành động này không thể hoàn tác.`
              : ""
        }
        confirmLabel="Xóa vĩnh viễn"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
