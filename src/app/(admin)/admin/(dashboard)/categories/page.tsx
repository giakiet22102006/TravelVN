"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { AdminListAlerts } from "@/components/admin/AdminListAlerts";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { useAdminSelection } from "@/components/admin/hooks/useAdminSelection";
import {
  type AdminDeleteConfirmState,
  useAdminBulkAction,
} from "@/components/admin/hooks/useAdminBulkAction";
import { CategoriesFilterBar } from "@/components/admin/categories/CategoriesFilterBar";
import { CategoriesTable } from "@/components/admin/categories/CategoriesTable";
import type {
  CategoryRow,
  CreatorOption,
} from "@/components/admin/categories/types";

function getCategoryDeleteDescription(
  confirmState: AdminDeleteConfirmState
): string {
  if (confirmState?.kind === "one") {
    return `Bạn có chắc muốn xóa danh mục "${confirmState.name}"?`;
  }
  if (confirmState?.kind === "bulk") {
    return `Bạn có chắc muốn xóa ${confirmState.count} danh mục đã chọn?`;
  }
  return "";
}

export default function AdminCategoriesPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("category_view");
  const canCreate = hasPermission("category_create");
  const canEdit = hasPermission("category_edit");
  const canDelete = hasPermission("category_delete");
  const canBulk = canEdit || canDelete;

  const [items, setItems] = useState<CategoryRow[]>([]);
  const [creators, setCreators] = useState<CreatorOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [status, setStatus] = useState("");
  const [createdById, setCreatedById] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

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

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) params.set("status", status);
      if (createdById) params.set("createdById", createdById);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/categories?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách danh mục");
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
      if (Array.isArray(data.creators)) setCreators(data.creators);
      clearSelection();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    status,
    createdById,
    startDate,
    endDate,
    debouncedSearch,
    clearSelection,
  ]);

  const deleteCategoryEndpoint = useCallback(
    (id: string) => `/api/admin/categories/${id}`,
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
    bulkEndpoint: "/api/admin/categories/bulk",
    deleteOneEndpoint: deleteCategoryEndpoint,
    defaultDeleteError: "Không thể xóa danh mục",
    defaultDeleteSuccess: "Xóa danh mục thành công!",
    onSuccess: setNotice,
    onError: setError,
    onAfterMutation: fetchCategories,
  });

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    fetchCategories();
  }, [canView, fetchCategories]);

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Quản lý danh mục" />
    );
  }

  function resetFilters() {
    setStatus("");
    setCreatedById("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total > 0 ? (page - 1) * limit + 1 : 0;
  const endRecord = Math.min(total, page * limit);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
        Quản lý danh mục
      </h1>

      <AdminListAlerts
        notice={notice}
        error={error}
        onClearNotice={() => setNotice("")}
        onClearError={() => setError("")}
      />

      <CategoriesFilterBar
        status={status}
        createdById={createdById}
        startDate={startDate}
        endDate={endDate}
        search={search}
        creators={creators}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        canCreate={canCreate}
        bulkAction={bulkAction}
        selectedCount={selectedIds.length}
        bulkLoading={bulkLoading}
        onStatusChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        onCreatedByChange={(v) => {
          setCreatedById(v);
          setPage(1);
        }}
        onStartDateChange={(v) => {
          setStartDate(v);
          setPage(1);
        }}
        onEndDateChange={(v) => {
          setEndDate(v);
          setPage(1);
        }}
        onSearchChange={setSearch}
        onResetFilters={resetFilters}
        onBulkActionChange={setBulkAction}
        onBulkApply={handleBulkApply}
      />

      <CategoriesTable
        items={items}
        loading={loading}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        selectedIds={selectedIds}
        isAllSelected={isAllSelected}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onDelete={requestDeleteOne}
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
        title="Xác nhận xóa danh mục"
        description={getCategoryDeleteDescription(confirmState)}
        confirmLabel="Xóa danh mục"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
