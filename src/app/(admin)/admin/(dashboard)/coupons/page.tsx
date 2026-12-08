"use client";

import { useCallback, useEffect, useState } from "react";
import { Filter, Plus, RotateCcw, Search, TicketPercent } from "lucide-react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { CouponsTable } from "@/components/admin/coupons/CouponsTable";
import { CouponFormModal } from "@/components/admin/coupons/CouponFormModal";
import {
  DEFAULT_COUPON_FORM,
  toDateInput,
  type CouponFormState,
  type CouponRow,
} from "@/components/admin/coupons/types";

export default function AdminCouponsPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("coupon_view");
  const canCreate = hasPermission("coupon_create");
  const canEdit = hasPermission("coupon_edit");
  const canDelete = hasPermission("coupon_delete");

  const [items, setItems] = useState<CouponRow[]>([]);
  const [activeFilter, setActiveFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponFormState>(DEFAULT_COUPON_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState<CouponRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (activeFilter) params.set("active", activeFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/coupons?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách mã giảm giá");
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, debouncedSearch]);

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchCoupons();
  }, [canView, fetchCoupons]);

  function openCreate() {
    setEditingId(null);
    setForm(DEFAULT_COUPON_FORM);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(c: CouponRow) {
    setEditingId(c.id);
    setForm({
      code: c.code,
      title: c.title,
      description: c.description,
      discountType: c.discountType,
      value: c.value,
      maxDiscountVND: c.maxDiscountVND,
      minOrderVND: c.minOrderVND,
      memberOnly: c.memberOnly,
      minTier: c.minTier || "",
      allowPaidOrderBypass: c.allowPaidOrderBypass,
      usageLimit: c.usageLimit ? String(c.usageLimit) : "",
      startsAt: toDateInput(c.startsAt),
      expiresAt: toDateInput(c.expiresAt),
      active: c.active,
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const endpoint = editingId
        ? `/api/admin/coupons/${editingId}`
        : "/api/admin/coupons";
      const res = await fetch(endpoint, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          code: form.code.trim().toUpperCase(),
          minTier: form.minTier || null,
          usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
          startsAt: form.startsAt || null,
          expiresAt: form.expiresAt || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.message || "Không thể lưu mã giảm giá");
        return;
      }
      setNotice(data.message);
      setModalOpen(false);
      await fetchCoupons();
    } catch {
      setFormError("Không thể kết nối máy chủ");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(c: CouponRow) {
    if (togglingId) return;
    setTogglingId(c.id);
    setError("");
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !c.active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể đổi trạng thái mã");
        return;
      }
      setNotice(data.message);
      await fetchCoupons();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setTogglingId(null);
    }
  }

  async function executeDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/coupons/${confirmDelete.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể xóa mã giảm giá");
        return;
      }
      setNotice(data.message);
      await fetchCoupons();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setDeleting(false);
      setConfirmDelete(null);
    }
  }

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Quản lý mã giảm giá" />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224] flex items-center gap-2.5">
            <TicketPercent className="w-7 h-7 text-[#4880FF]" />
            <span>Mã giảm giá &amp; Khuyến mãi</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#606060] mt-1">
            Quản lý mã ưu đãi động trong PostgreSQL, kiểm soát hạn mức lượt dùng
            và điều kiện thành viên.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="h-11 px-5 rounded-[14px] bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Tạo mã giảm giá
          </button>
        )}
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="text-xs underline"
          >
            Đóng
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="text-xs underline"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo trạng thái kích hoạt"
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="true">Đang kích hoạt</option>
          <option value="false">Đang tạm dừng</option>
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã hoặc tên chương trình..."
            className="h-10 w-64 pl-9 pr-3 rounded-lg border border-[#D5D5D5] text-sm focus:outline-none focus:border-[#4880FF]"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveFilter("");
            setSearch("");
            setDebouncedSearch("");
          }}
          className="h-10 px-3 rounded-lg text-sm font-bold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Xóa bộ lọc
        </button>
      </div>

      <CouponsTable
        items={items}
        loading={loading}
        canEdit={canEdit}
        canDelete={canDelete}
        togglingId={togglingId}
        onToggleActive={(c) => void handleToggleActive(c)}
        onEdit={openEdit}
        onDelete={setConfirmDelete}
      />

      <CouponFormModal
        open={modalOpen}
        editingId={editingId}
        form={form}
        formError={formError}
        saving={saving}
        onChange={setForm}
        onSubmit={handleSave}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Xác nhận xóa mã giảm giá"
        description={
          confirmDelete
            ? `Bạn có chắc muốn xóa mã giảm giá "${confirmDelete.code}"? Các đơn hàng cũ đã dùng mã này sẽ không bị ảnh hưởng.`
            : ""
        }
        confirmLabel="Xóa mã"
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => void executeDelete()}
      />
    </div>
  );
}
