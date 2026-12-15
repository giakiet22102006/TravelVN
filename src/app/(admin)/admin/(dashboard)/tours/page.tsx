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
import { ToursFilterBar } from "@/components/admin/tours/ToursFilterBar";
import { ToursTable } from "@/components/admin/tours/ToursTable";
import type { TourFilterOption, TourRow } from "@/components/admin/tours/types";

function buildAdminToursQuery(params: {
  page: number;
  limit: number;
  status: string;
  createdById: string;
  categoryId: string;
  priceRange: string;
  startDate: string;
  endDate: string;
  search: string;
}): string {
  const sp = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  });
  if (params.status) sp.set("status", params.status);
  if (params.createdById) sp.set("createdById", params.createdById);
  if (params.categoryId) sp.set("categoryId", params.categoryId);
  if (params.priceRange) sp.set("priceRange", params.priceRange);
  if (params.startDate) sp.set("startDate", params.startDate);
  if (params.endDate) sp.set("endDate", params.endDate);
  if (params.search) sp.set("search", params.search);
  return sp.toString();
}

function getTourTrashConfirmDescription(
  confirmState: AdminDeleteConfirmState
): string {
  if (confirmState?.kind === "one") {
    return `Bạn có chắc muốn chuyển tour "${confirmState.name}" vào thùng rác?`;
  }
  if (confirmState?.kind === "bulk") {
    return `Bạn có chắc muốn chuyển ${confirmState.count} tour đã chọn vào thùng rác?`;
  }
  return "";
}

export default function AdminToursPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("tour_view");
  const canCreate = hasPermission("tour_create");
  const canEdit = hasPermission("tour_edit");
  const canDelete = hasPermission("tour_delete");
  const canTrash = hasPermission("tour_trash");
  const canBulk = canEdit || canDelete;

  const [items, setItems] = useState<TourRow[]>([]);
  const [creators, setCreators] = useState<TourFilterOption[]>([]);
  const [categories, setCategories] = useState<TourFilterOption[]>([]);
  const [total, setTotal] = useState(0);
  const [trashCount, setTrashCount] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [status, setStatus] = useState("");
  const [createdById, setCreatedById] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priceRange, setPriceRange] = useState("");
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

  const fetchTours = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildAdminToursQuery({
        page,
        limit,
        status,
        createdById,
        categoryId,
        priceRange,
        startDate,
        endDate,
        search: debouncedSearch,
      });

      const res = await fetch(`/api/admin/tours?${qs}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách tour");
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
      setTrashCount(data.trashCount || 0);
      if (Array.isArray(data.creators)) setCreators(data.creators);
      if (Array.isArray(data.categories)) setCategories(data.categories);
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
    categoryId,
    priceRange,
    startDate,
    endDate,
    debouncedSearch,
    clearSelection,
  ]);

  const deleteTourEndpoint = useCallback(
    (id: string) => `/api/admin/tours/${id}`,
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
    deleteOneEndpoint: deleteTourEndpoint,
    defaultDeleteError: "Không thể chuyển tour vào thùng rác",
    onSuccess: setNotice,
    onError: setError,
    onAfterMutation: fetchTours,
  });

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    fetchTours();
  }, [canView, fetchTours]);

  if (forbidden) {
    return <AdminForbiddenCard title="Bạn không có quyền xem Quản lý tour" />;
  }

  function resetFilters() {
    setStatus("");
    setCreatedById("");
    setCategoryId("");
    setPriceRange("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
        Quản lý tour
      </h1>

      <AdminListAlerts
        notice={notice}
        error={error}
        onClearNotice={() => setNotice("")}
        onClearError={() => setError("")}
      />

      <ToursFilterBar
        status={status}
        createdById={createdById}
        categoryId={categoryId}
        priceRange={priceRange}
        startDate={startDate}
        endDate={endDate}
        search={search}
        creators={creators}
        categories={categories}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        canCreate={canCreate}
        canTrash={canTrash}
        trashCount={trashCount}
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
        onCategoryChange={(v) => {
          setCategoryId(v);
          setPage(1);
        }}
        onPriceRangeChange={(v) => {
          setPriceRange(v);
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

      <ToursTable
        items={items}
        loading={loading}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        selectedIds={selectedIds}
        isAllSelected={isAllSelected}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onSoftDelete={requestDeleteOne}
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
        title="Chuyển tour vào thùng rác"
        description={getTourTrashConfirmDescription(confirmState)}
        confirmLabel="Chuyển vào thùng rác"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
