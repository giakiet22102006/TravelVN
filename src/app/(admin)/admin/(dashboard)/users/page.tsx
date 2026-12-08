"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { UsersFilterBar } from "@/components/admin/users/UsersFilterBar";
import { UsersTable } from "@/components/admin/users/UsersTable";
import { Customer360Drawer } from "@/components/admin/users/Customer360Drawer";
import { UserEditModal } from "@/components/admin/users/UserEditModal";
import type {
  Customer360Detail,
  UserEditFormValues,
  UserRow,
} from "@/components/admin/users/types";

const EMPTY_FORM: UserEditFormValues = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  avatar: "",
  status: "ACTIVE",
};

export default function AdminUsersPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("user_view");
  const canEdit = hasPermission("user_edit");

  const [items, setItems] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [status, setStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<
    | { kind: "one"; id: string; name: string }
    | { kind: "bulk"; count: number }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<UserEditFormValues>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState("");
  const [customer360, setCustomer360] = useState<Customer360Detail | null>(null);
  const [pointsDelta, setPointsDelta] = useState("50");
  const [pointsReason, setPointsReason] = useState("");
  const [adjustingPoints, setAdjustingPoints] = useState(false);
  const [pointsNotice, setPointsNotice] = useState("");
  const [pointsError, setPointsError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!modalOpen && !drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving && !adjustingPoints) {
        setModalOpen(false);
        setDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modalOpen, drawerOpen, saving, adjustingPoints]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) params.set("status", status);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách người dùng");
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
      setSelectedIds([]);
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, status, startDate, endDate, debouncedSearch]);

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchUsers();
  }, [canView, fetchUsers]);

  const loadCustomer360 = useCallback(async (userId: string) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    setDrawerError("");
    setPointsNotice("");
    setPointsError("");
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.item) {
        setDrawerError(data.message || "Không thể tải hồ sơ khách hàng");
        return;
      }
      setCustomer360(data.item as Customer360Detail);
    } catch {
      setDrawerError("Không thể kết nối máy chủ");
    } finally {
      setDrawerLoading(false);
    }
  }, []);

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Quản lý người dùng" />
    );
  }

  function resetFilters() {
    setStatus("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  function openEditModal(user: UserRow) {
    setEditingId(user.id);
    setFormValues({
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || "",
      address: user.address || "",
      avatar: user.avatar || "",
      status: user.status,
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setFormError("");
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formValues.fullName,
          email: formValues.email,
          phone: formValues.phone || null,
          address: formValues.address || null,
          avatar: formValues.avatar || null,
          status: formValues.status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.message || "Không thể cập nhật người dùng");
        return;
      }
      setNotice(data.message);
      setModalOpen(false);
      await fetchUsers();
    } catch {
      setFormError("Không thể kết nối máy chủ");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustPoints(e: React.FormEvent) {
    e.preventDefault();
    if (!customer360 || !canEdit || adjustingPoints) return;
    setPointsError("");
    setPointsNotice("");
    setAdjustingPoints(true);
    try {
      const res = await fetch(`/api/admin/users/${customer360.id}/points`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pointsDelta: Number(pointsDelta),
          reason: pointsReason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPointsError(data.message || "Không thể điều chỉnh điểm thưởng");
        return;
      }
      setPointsNotice(data.message);
      setPointsReason("");
      await Promise.all([loadCustomer360(customer360.id), fetchUsers()]);
    } catch {
      setPointsError("Không thể kết nối máy chủ");
    } finally {
      setAdjustingPoints(false);
    }
  }

  async function executeBulk(action: string) {
    setError("");
    setBulkLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selectedIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể thực hiện thao tác hàng loạt");
        return;
      }
      setNotice(data.message);
      setBulkAction("");
      await fetchUsers();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkApply() {
    if (!bulkAction || selectedIds.length === 0 || bulkLoading) return;
    if (bulkAction === "DELETE") {
      setConfirmState({ kind: "bulk", count: selectedIds.length });
      return;
    }
    try {
      await executeBulk(bulkAction);
    } catch {
      setError("Không thể kết nối máy chủ");
    }
  }

  async function executeConfirm() {
    if (!confirmState) return;
    setConfirmLoading(true);
    setError("");
    try {
      if (confirmState.kind === "one") {
        const res = await fetch(`/api/admin/users/${confirmState.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.message || "Không thể xóa người dùng");
          return;
        }
        setNotice(data.message);
        await fetchUsers();
      } else {
        await executeBulk("DELETE");
      }
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setConfirmLoading(false);
      setConfirmState(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);
  const confirmDescription =
    confirmState?.kind === "one"
      ? `Bạn có chắc muốn xóa người dùng "${confirmState.name}"?`
      : confirmState?.kind === "bulk"
        ? `Bạn có chắc muốn xóa ${confirmState.count} người dùng đã chọn?`
        : "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          Quản lý người dùng (Customer 360)
        </h1>
        <p className="text-xs sm:text-sm text-[#606060] mt-1">
          Xem hồ sơ chi tiêu, lịch sử đơn hàng, hạng thành viên và điều chỉnh
          điểm thưởng CSKH.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="text-xs underline">Đóng</button>
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="text-xs underline">Đóng</button>
        </div>
      )}

      <UsersFilterBar
        canEdit={canEdit}
        status={status}
        startDate={startDate}
        endDate={endDate}
        search={search}
        bulkAction={bulkAction}
        bulkLoading={bulkLoading}
        selectedCount={selectedIds.length}
        onStatusChange={(val) => {
          setStatus(val);
          setPage(1);
        }}
        onStartDateChange={(val) => {
          setStartDate(val);
          setPage(1);
        }}
        onEndDateChange={(val) => {
          setEndDate(val);
          setPage(1);
        }}
        onSearchChange={setSearch}
        onResetFilters={resetFilters}
        onBulkActionChange={setBulkAction}
        onBulkApply={() => void handleBulkApply()}
      />

      <UsersTable
        items={items}
        loading={loading}
        canEdit={canEdit}
        selectedIds={selectedIds}
        onSelectAll={(checked) =>
          setSelectedIds(checked ? items.map((it) => it.id) : [])
        }
        onToggleSelect={(id) =>
          setSelectedIds((prev) =>
            prev.includes(id)
              ? prev.filter((item) => item !== id)
              : [...prev, id]
          )
        }
        onView360={(id) => void loadCustomer360(id)}
        onEdit={openEditModal}
        onDelete={(id, name) => setConfirmState({ kind: "one", id, name })}
        page={page}
        total={total}
        totalPages={totalPages}
        startRecord={startRecord}
        endRecord={endRecord}
        onPageChange={setPage}
      />

      <Customer360Drawer
        open={drawerOpen}
        loading={drawerLoading}
        error={drawerError}
        customer={customer360}
        canEdit={canEdit}
        pointsDelta={pointsDelta}
        pointsReason={pointsReason}
        adjustingPoints={adjustingPoints}
        pointsNotice={pointsNotice}
        pointsError={pointsError}
        onPointsDeltaChange={setPointsDelta}
        onPointsReasonChange={setPointsReason}
        onAdjustPoints={handleAdjustPoints}
        onClose={() => setDrawerOpen(false)}
      />

      <UserEditModal
        open={modalOpen && Boolean(editingId)}
        values={formValues}
        saving={saving}
        error={formError}
        onChange={(patch) => setFormValues((prev) => ({ ...prev, ...patch }))}
        onSubmit={handleSaveUser}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title="Xác nhận xóa người dùng"
        description={confirmDescription}
        confirmLabel="Xóa người dùng"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
