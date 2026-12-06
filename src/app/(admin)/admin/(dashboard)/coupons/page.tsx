"use client";

import { useCallback, useEffect, useState } from "react";
import { CouponDiscountType } from "@prisma/client";
import {
  Filter,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  TicketPercent,
  Trash2,
  X,
} from "lucide-react";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";

interface CouponRow {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  value: number;
  maxDiscountVND: number;
  minOrderVND: number;
  memberOnly: boolean;
  minTier: string | null;
  allowPaidOrderBypass: boolean;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  active: boolean;
}

interface CouponFormState {
  code: string;
  title: string;
  description: string;
  discountType: CouponDiscountType;
  value: number;
  maxDiscountVND: number;
  minOrderVND: number;
  memberOnly: boolean;
  minTier: string;
  allowPaidOrderBypass: boolean;
  usageLimit: string;
  startsAt: string;
  expiresAt: string;
  active: boolean;
}

const DEFAULT_FORM: CouponFormState = {
  code: "",
  title: "",
  description: "",
  discountType: CouponDiscountType.FIXED,
  value: 200000,
  maxDiscountVND: 200000,
  minOrderVND: 0,
  memberOnly: false,
  minTier: "",
  allowPaidOrderBypass: false,
  usageLimit: "",
  startsAt: "",
  expiresAt: "",
  active: true,
};

function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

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
  const [form, setForm] = useState<CouponFormState>(DEFAULT_FORM);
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
    setForm(DEFAULT_FORM);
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

      {/* Table */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[920px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              <th className="py-4 px-4">Mã &amp; Chương trình</th>
              <th className="py-4 px-3">Mức giảm</th>
              <th className="py-4 px-3">Điều kiện áp dụng</th>
              <th className="py-4 px-3">Lượt sử dụng</th>
              <th className="py-4 px-3">Thời hạn</th>
              <th className="py-4 px-3 text-center">Trạng thái</th>
              {(canEdit || canDelete) && (
                <th className="py-4 px-4 text-right">Hành động</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#667479]">
                  Đang tải mã giảm giá...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#667479]">
                  Chưa có mã giảm giá nào.
                </td>
              </tr>
            ) : (
              items.map((c) => {
                const usagePct =
                  c.usageLimit && c.usageLimit > 0
                    ? Math.min(
                        100,
                        Math.round((c.usedCount / c.usageLimit) * 100)
                      )
                    : 0;
                return (
                  <tr key={c.id} className="hover:bg-[#F5F6FA]/60 align-top">
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-extrabold text-[#4880FF]">
                        {c.code}
                      </div>
                      <div className="text-xs font-bold text-[#202224] mt-0.5">
                        {c.title}
                      </div>
                      {c.description && (
                        <div className="text-[11px] text-[#606060] line-clamp-2 max-w-[240px] mt-0.5">
                          {c.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs tabular-nums">
                      <div className="font-extrabold text-[#B91C1C]">
                        {c.discountType === "PERCENT"
                          ? `Giảm ${c.value}%`
                          : `Giảm ${formatCurrencyVND(c.value)}`}
                      </div>
                      <div className="text-[#606060] mt-0.5">
                        Tối đa: {formatCurrencyVND(c.maxDiscountVND)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs space-y-1 text-[#606060]">
                      <div>
                        Đơn tối thiểu:{" "}
                        <strong className="text-[#202224]">
                          {c.minOrderVND > 0
                            ? formatCurrencyVND(c.minOrderVND)
                            : "Không"}
                        </strong>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {c.memberOnly && (
                          <span className="px-2 py-0.5 rounded bg-[#EAF2FF] text-[#1D4ED8] text-[10px] font-bold">
                            Chỉ thành viên
                          </span>
                        )}
                        {c.minTier && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-[#B45309] text-[10px] font-bold">
                            Hạng {c.minTier}+
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs tabular-nums min-w-[130px]">
                      <div className="font-bold text-[#202224]">
                        {c.usedCount} / {c.usageLimit ?? "∞"}
                      </div>
                      {c.usageLimit && (
                        <div className="w-full h-1.5 rounded-full bg-[#EAECEE] overflow-hidden mt-1.5">
                          <div
                            className={`h-full rounded-full ${
                              usagePct >= 90 ? "bg-[#EA0234]" : "bg-[#4880FF]"
                            }`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#606060] tabular-nums whitespace-nowrap">
                      <div>Từ: {c.startsAt ? formatDateVN(c.startsAt) : "Ngay"}</div>
                      <div>
                        Đến: {c.expiresAt ? formatDateVN(c.expiresAt) : "Vô hạn"}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                          c.active
                            ? "bg-[#CCFBF1] text-[#0F766E]"
                            : "bg-[#FEE2E2] text-[#B91C1C]"
                        }`}
                      >
                        {c.active ? "Hoạt động" : "Tạm dừng"}
                      </span>
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                disabled={togglingId === c.id}
                                onClick={() => void handleToggleActive(c)}
                                title={c.active ? "Tạm dừng mã" : "Kích hoạt mã"}
                                className="p-2 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] text-[#606060] hover:text-[#4880FF] disabled:opacity-50"
                              >
                                {togglingId === c.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Power className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                title="Chỉnh sửa"
                                className="p-2 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] text-[#202224] hover:text-[#4880FF]"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(c)}
                              title="Xóa mã"
                              className="p-2 rounded-lg border border-[#FECACA] bg-[#FAFBFD] hover:bg-red-50 text-[#B91C1C]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#E0E0E0] shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-3">
              <h2 className="text-lg font-bold text-[#202224]">
                {editingId ? `Sửa mã giảm giá ${form.code}` : "Tạo mã giảm giá mới"}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Đóng"
                className="w-8 h-8 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Mã giảm giá <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="VD: HE2026"
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm font-mono uppercase focus:bg-white focus:outline-none focus:border-[#4880FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Tên chương trình <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="VD: Ưu đãi du lịch Hè 2026"
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:bg-white focus:outline-none focus:border-[#4880FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Loại giảm giá
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountType: e.target.value as CouponDiscountType,
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  >
                    <option value="FIXED">Số tiền cố định (VNĐ)</option>
                    <option value="PERCENT">Phần trăm (%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Giá trị giảm ({form.discountType === "PERCENT" ? "%" : "VNĐ"})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={form.discountType === "PERCENT" ? 100 : undefined}
                    required
                    value={form.value}
                    onChange={(e) =>
                      setForm({ ...form, value: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Giảm tối đa (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.maxDiscountVND}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        maxDiscountVND: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Đơn tối thiểu (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.minOrderVND}
                    onChange={(e) =>
                      setForm({ ...form, minOrderVND: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Giới hạn tổng lượt dùng (để trống = không giới hạn)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.usageLimit}
                    onChange={(e) =>
                      setForm({ ...form, usageLimit: e.target.value })
                    }
                    placeholder="VD: 100"
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Hạng thành viên tối thiểu
                  </label>
                  <select
                    value={form.minTier}
                    onChange={(e) =>
                      setForm({ ...form, minTier: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  >
                    <option value="">Không yêu cầu hạng</option>
                    <option value="BRONZE">Đồng (BRONZE)</option>
                    <option value="SILVER">Bạc (SILVER)</option>
                    <option value="GOLD">Vàng (GOLD)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Ngày bắt đầu
                  </label>
                  <input
                    type="date"
                    value={form.startsAt}
                    onChange={(e) =>
                      setForm({ ...form, startsAt: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#606060] mb-1">
                    Ngày hết hạn
                  </label>
                  <input
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) =>
                      setForm({ ...form, expiresAt: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#606060] mb-1">
                  Mô tả điều kiện
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full p-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-sm font-medium text-[#202224]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) =>
                      setForm({ ...form, active: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#4880FF]"
                  />
                  <span>Đang kích hoạt</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.memberOnly}
                    onChange={(e) =>
                      setForm({ ...form, memberOnly: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#4880FF]"
                  />
                  <span>Chỉ dành cho thành viên đăng nhập</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowPaidOrderBypass}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        allowPaidOrderBypass: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#4880FF]"
                  />
                  <span>Khách đã có đơn PAID được miễn yêu cầu hạng</span>
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-[#D5D5D5] text-sm font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 px-6 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? "Lưu cập nhật" : "Tạo mã"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
