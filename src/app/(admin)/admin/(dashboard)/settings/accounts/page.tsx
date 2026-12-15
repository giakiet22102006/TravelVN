"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
import { AccountsFilterBar } from "@/components/admin/accounts/AccountsFilterBar";
import { AccountsTable } from "@/components/admin/accounts/AccountsTable";
import type {
  AdminAccountRow,
  RoleOption,
} from "@/components/admin/accounts/types";

function getAccountDeleteDescription(
  confirmState: AdminDeleteConfirmState
): string {
  if (confirmState?.kind === "one") {
    return `Bạn có chắc muốn xóa tài khoản "${confirmState.name}"?`;
  }
  if (confirmState?.kind === "bulk") {
    return `Bạn có chắc muốn xóa ${confirmState.count} tài khoản đã chọn?`;
  }
  return "";
}

export default function AdminAccountsPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("admin_view");
  const canCreate = hasPermission("admin_create");
  const canEdit = hasPermission("admin_edit");
  const canDelete = hasPermission("admin_delete");
  const canBulk = canEdit || canDelete;

  const [items, setItems] = useState<AdminAccountRow[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [status, setStatus] = useState("");
  const [roleId, setRoleId] = useState("");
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

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) params.set("status", status);
      if (roleId) params.set("roleId", roleId);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(
        `/api/admin/settings/accounts?${params.toString()}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách tài khoản quản trị");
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
      if (Array.isArray(data.roles)) setRoles(data.roles);
      clearSelection();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    status,
    roleId,
    startDate,
    endDate,
    debouncedSearch,
    clearSelection,
  ]);

  const deleteAccountEndpoint = useCallback(
    (id: string) => `/api/admin/settings/accounts/${id}`,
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
    bulkEndpoint: "/api/admin/settings/accounts",
    deleteOneEndpoint: deleteAccountEndpoint,
    defaultBulkError: "Thao tác hàng loạt thất bại",
    defaultDeleteError: "Không thể xóa tài khoản",
    onSuccess: setNotice,
    onError: setError,
    onAfterMutation: fetchAccounts,
  });

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    fetchAccounts();
  }, [canView, fetchAccounts]);

  if (forbidden) {
    return (
      <AdminForbiddenCard
        title="Bạn không có quyền xem Tài khoản quản trị"
        backHref="/admin/settings"
        backLabel="Quay lại Cài đặt chung"
      />
    );
  }

  function resetFilters() {
    setStatus("");
    setRoleId("");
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          Tài khoản quản trị
        </h1>
        <Link
          href="/admin/settings"
          className="text-sm font-bold text-[#4880FF] hover:underline"
        >
          ← Cài đặt chung
        </Link>
      </div>

      <AdminListAlerts
        notice={notice}
        error={error}
        onClearNotice={() => setNotice("")}
        onClearError={() => setError("")}
      />

      <AccountsFilterBar
        status={status}
        roleId={roleId}
        startDate={startDate}
        endDate={endDate}
        search={search}
        roles={roles}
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
        onRoleChange={(v) => {
          setRoleId(v);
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

      <AccountsTable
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
        title="Xác nhận xóa tài khoản"
        description={getAccountDeleteDescription(confirmState)}
        confirmLabel="Xóa tài khoản"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
