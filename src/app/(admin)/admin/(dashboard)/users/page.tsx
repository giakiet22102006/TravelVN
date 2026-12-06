"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
} from "@/lib/permissions";
import { OrderStatus, PaymentStatus, RefundStatus } from "@prisma/client";
import { ImageUploadBox } from "@/components/admin/ImageUploadBox";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  avatar: string | null;
  status: "INITIAL" | "ACTIVE" | "INACTIVE";
  loyaltyPoints?: number;
  lifetimePoints?: number;
  createdAt: string;
}

interface Customer360Detail extends UserRow {
  provider?: string;
  loyaltyPoints: number;
  lifetimePoints: number;
  memberTier: {
    tier: "BRONZE" | "SILVER" | "GOLD";
    label: string;
    progressPercent: number;
    pointsToNext: number;
  };
  paidOrderCount: number;
  totalSpent: number;
  orders: Array<{
    id: string;
    code: string;
    total: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
    createdAt: string;
    items: Array<{ id: string; name: string; departureDate: string | null }>;
  }>;
  loyaltyTransactions: Array<{
    id: string;
    type: string;
    points: number;
    description: string;
    createdAt: string;
  }>;
}

const TIER_BADGE_CLASSES: Record<string, string> = {
  GOLD: "bg-amber-100 text-[#B45309] border border-amber-300",
  SILVER: "bg-slate-100 text-slate-700 border border-slate-300",
  BRONZE: "bg-orange-50 text-orange-800 border border-orange-200",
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

  // Edit User Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formAvatar, setFormAvatar] = useState("");
  const [formStatus, setFormStatus] = useState<
    "INITIAL" | "ACTIVE" | "INACTIVE"
  >("ACTIVE");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // Customer 360 Drawer state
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
    setFormFullName(user.fullName);
    setFormEmail(user.email);
    setFormPhone(user.phone || "");
    setFormAddress(user.address || "");
    setFormAvatar(user.avatar || "");
    setFormStatus(user.status);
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
          fullName: formFullName,
          email: formEmail,
          phone: formPhone || null,
          address: formAddress || null,
          avatar: formAvatar || null,
          status: formStatus,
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

  function handleDelete(id: string, name: string) {
    setConfirmState({ kind: "one", id, name });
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
          aria-label="Lọc theo trạng thái"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Trạng thái</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="INITIAL">Khởi tạo</option>
          <option value="INACTIVE">Tạm dừng</option>
        </select>

        <div className="flex items-center gap-2">
          <input
            aria-label="Từ ngày"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
          <span className="text-sm text-[#667479]">-</span>
          <input
            aria-label="Đến ngày"
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="h-10 px-3 rounded-lg text-sm font-bold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Xóa bộ lọc
        </button>
      </div>

      {/* Action & Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        {canEdit && (
          <div className="flex items-center bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden">
            <select
              aria-label="Hành động hàng loạt"
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value)}
              className="h-11 px-4 text-sm font-semibold bg-white focus:outline-none"
            >
              <option value="">-- Hành động --</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Tạm dừng</option>
              <option value="DELETE">Xóa</option>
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
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-[#667479] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, email, SĐT..."
            className="h-11 w-64 sm:w-72 pl-10 pr-4 rounded-[14px] bg-white border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#4880FF]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              {canEdit && (
                <th className="py-3.5 px-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả người dùng"
                    checked={
                      items.length > 0 && selectedIds.length === items.length
                    }
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked ? items.map((it) => it.id) : []
                      )
                    }
                    className="w-4 h-4 rounded accent-[#4880FF]"
                  />
                </th>
              )}
              <th className="py-3.5 px-3">Họ tên</th>
              <th className="py-3.5 px-2 text-center">Ảnh</th>
              <th className="py-3.5 px-3">Email &amp; SĐT</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">Điểm thưởng</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Trạng thái</th>
              <th className="py-3.5 px-3 text-center whitespace-nowrap">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td
                  colSpan={canEdit ? 7 : 6}
                  className="py-10 text-center text-[#667479]"
                >
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td
                  colSpan={canEdit ? 7 : 6}
                  className="py-10 text-center text-[#667479]"
                >
                  Không có người dùng nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((u) => (
                <tr key={u.id} className="hover:bg-[#F5F6FA]/60">
                  {canEdit && (
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        aria-label={`Chọn người dùng ${u.fullName}`}
                        checked={selectedIds.includes(u.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(u.id)
                              ? prev.filter((item) => item !== u.id)
                              : [...prev, u.id]
                          )
                        }
                        className="w-4 h-4 rounded accent-[#4880FF]"
                      />
                    </td>
                  )}
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => void loadCustomer360(u.id)}
                      className="font-bold text-[#202224] hover:text-[#4880FF] text-left"
                    >
                      {u.fullName}
                    </button>
                    {u.address && (
                      <div className="text-xs text-[#667479] max-w-[200px] truncate mt-0.5">
                        {u.address}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="w-11 h-11 mx-auto rounded-lg overflow-hidden bg-[#F5F6FA] border border-[#E0E0E0] flex items-center justify-center">
                      {u.avatar ? (
                        <img
                          src={u.avatar}
                          alt={u.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-bold text-[#4880FF]">
                          {u.fullName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs space-y-0.5">
                    <div className="font-semibold text-[#202224]">{u.email}</div>
                    <div className="text-[#606060]">{u.phone || "—"}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right text-xs tabular-nums">
                    <div className="font-extrabold text-[#0F766E]">
                      {(u.loyaltyPoints ?? 0).toLocaleString("vi-VN")} điểm
                    </div>
                    <div className="text-[11px] text-[#667479]">
                      Tích lũy: {(u.lifetimePoints ?? 0).toLocaleString("vi-VN")}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    {u.status === "ACTIVE" ? (
                      <span className="inline-block px-3 py-1 rounded-md bg-[#CCFBF1] text-[#0F766E] text-xs font-bold">
                        Hoạt động
                      </span>
                    ) : u.status === "INITIAL" ? (
                      <span className="inline-block px-3 py-1 rounded-md bg-[#FEF3C7] text-[#B45309] text-xs font-bold">
                        Khởi tạo
                      </span>
                    ) : (
                      <span className="inline-block px-3 py-1 rounded-md bg-[#FEE2E2] text-[#B91C1C] text-xs font-bold">
                        Tạm dừng
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => void loadCustomer360(u.id)}
                        className="p-2 hover:bg-[#4880FF]/10 text-[#4880FF]"
                        title="Hồ sơ Customer 360 & Điểm thưởng"
                        aria-label={`Xem hồ sơ 360 của ${u.fullName}`}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="p-2 border-l border-[#D5D5D5] hover:bg-[#4880FF]/10 text-[#202224] hover:text-[#4880FF]"
                            title="Chỉnh sửa"
                            aria-label={`Chỉnh sửa ${u.fullName}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id, u.fullName)}
                            className="p-2 border-l border-[#D5D5D5] hover:bg-red-50 text-[#B91C1C]"
                            title="Xóa"
                            aria-label={`Xóa ${u.fullName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#606060] font-semibold">
        <div>
          Hiển thị {startRecord} - {endRecord} của {total}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Trước
          </button>
          <span className="px-2">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            Sau
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Customer 360 Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex justify-end"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!adjustingPoints) setDrawerOpen(false);
          }}
        >
          <div
            className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-[#E0E0E0] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 px-6 py-4 bg-white border-b border-[#E0E0E0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#4880FF]" />
                <h2 className="text-lg font-bold text-[#202224]">
                  Hồ sơ Customer 360
                </h2>
              </div>
              <button
                type="button"
                disabled={adjustingPoints}
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng"
                className="w-9 h-9 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {drawerLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#606060]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4880FF]" />
                  Đang tải hồ sơ khách hàng...
                </div>
              ) : drawerError || !customer360 ? (
                <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-4 text-sm font-medium">
                  {drawerError || "Không tìm thấy hồ sơ khách hàng"}
                </div>
              ) : (
                <>
                  {/* Identity & Tier */}
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-extrabold text-[#202224]">
                        {customer360.fullName}
                      </h3>
                      <p className="text-xs text-[#606060] mt-0.5">
                        {customer360.email}
                        {customer360.phone ? ` • ${customer360.phone}` : ""}
                      </p>
                      <p className="text-[11px] text-[#667479] mt-0.5">
                        Đăng nhập: {customer360.provider || "CREDENTIALS"} • Tham
                        gia: {formatDateTimeVN(customer360.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                        TIER_BADGE_CLASSES[customer360.memberTier.tier] ||
                        TIER_BADGE_CLASSES.BRONZE
                      }`}
                    >
                      {customer360.memberTier.label}
                    </span>
                  </div>

                  {/* KPI Summary */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3.5">
                      <div className="text-[11px] font-semibold text-[#606060]">
                        Tổng chi tiêu (LTV)
                      </div>
                      <div className="text-base font-extrabold text-[#202224] mt-1 tabular-nums">
                        {formatCurrencyVND(customer360.totalSpent)}
                      </div>
                      <div className="text-[11px] text-[#0F766E] mt-0.5">
                        {customer360.paidOrderCount} đơn đã thanh toán
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3.5">
                      <div className="text-[11px] font-semibold text-[#606060]">
                        Điểm khả dụng
                      </div>
                      <div className="text-base font-extrabold text-[#0F766E] mt-1 tabular-nums">
                        {customer360.loyaltyPoints.toLocaleString("vi-VN")}
                      </div>
                      <div className="text-[11px] text-[#606060] mt-0.5">
                        ≈ {formatCurrencyVND(customer360.loyaltyPoints * 1000)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3.5">
                      <div className="text-[11px] font-semibold text-[#606060]">
                        Điểm tích lũy hạng
                      </div>
                      <div className="text-base font-extrabold text-[#4880FF] mt-1 tabular-nums">
                        {customer360.lifetimePoints.toLocaleString("vi-VN")}
                      </div>
                      <div className="text-[11px] text-[#606060] mt-0.5">
                        {customer360.memberTier.pointsToNext > 0
                          ? `Còn ${customer360.memberTier.pointsToNext} lên hạng`
                          : "Hạng cao nhất"}
                      </div>
                    </div>
                  </div>

                  {/* Goodwill Points Adjustment Form */}
                  {canEdit && (
                    <form
                      onSubmit={handleAdjustPoints}
                      className="rounded-xl border border-[#BFD6FF] bg-[#EAF2FF]/40 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-[#1E3A8A]">
                        <Sparkles className="w-4 h-4 text-[#4880FF]" />
                        <span>Điều chỉnh điểm thưởng (Goodwill CSKH)</span>
                      </div>

                      {pointsNotice && (
                        <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 text-xs font-semibold">
                          {pointsNotice}
                        </div>
                      )}
                      {pointsError && (
                        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-xs font-semibold">
                          {pointsError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-[#606060] mb-1">
                            Số điểm (+/-)
                          </label>
                          <input
                            type="number"
                            required
                            value={pointsDelta}
                            onChange={(e) => setPointsDelta(e.target.value)}
                            placeholder="50 hoặc -50"
                            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#606060] mb-1">
                            Lý do điều chỉnh (bắt buộc)
                          </label>
                          <input
                            type="text"
                            required
                            minLength={5}
                            maxLength={200}
                            value={pointsReason}
                            onChange={(e) => setPointsReason(e.target.value)}
                            placeholder="VD: Bù điểm thiện chí do chuyến bay delay..."
                            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={adjustingPoints}
                          className="h-9 px-4 rounded-lg bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {adjustingPoints && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          Xác nhận điều chỉnh điểm
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Recent Orders */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-bold text-[#202224] flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-[#4880FF]" />
                      <span>Đơn hàng gần đây ({customer360.orders.length})</span>
                    </h4>
                    {customer360.orders.length === 0 ? (
                      <p className="text-xs text-[#667479] italic">
                        Khách hàng chưa có đơn đặt tour nào.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
                        {customer360.orders.map((ord) => (
                          <div
                            key={ord.id}
                            className="p-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <Link
                                href={`/admin/orders/edit/${ord.id}`}
                                className="font-bold text-[#4880FF] hover:underline"
                              >
                                {ord.code}
                              </Link>
                              <div className="text-[#202224] truncate mt-0.5">
                                {ord.items[0]?.name || "Tour du lịch"}
                              </div>
                              <div className="text-[11px] text-[#667479]">
                                {formatDateTimeVN(ord.createdAt)}
                              </div>
                            </div>
                            <div className="text-right shrink-0 space-y-1">
                              <div className="font-extrabold text-[#B91C1C] tabular-nums">
                                {formatCurrencyVND(ord.total)}
                              </div>
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                  ORDER_STATUS_BADGE_CLASSES[ord.status]
                                }`}
                              >
                                {ORDER_STATUS_LABELS[ord.status]}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Loyalty Ledger */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-bold text-[#202224]">
                      Lịch sử điểm thưởng ({customer360.loyaltyTransactions.length})
                    </h4>
                    {customer360.loyaltyTransactions.length === 0 ? (
                      <p className="text-xs text-[#667479] italic">
                        Chưa có giao dịch điểm thưởng.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
                        {customer360.loyaltyTransactions.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-3 flex items-start justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[#202224]">
                                {tx.description}
                              </div>
                              <div className="text-[11px] text-[#667479] mt-0.5">
                                {tx.type} • {formatDateTimeVN(tx.createdAt)}
                              </div>
                            </div>
                            <span
                              className={`font-extrabold tabular-nums shrink-0 ${
                                tx.points >= 0
                                  ? "text-[#0F766E]"
                                  : "text-[#B91C1C]"
                              }`}
                            >
                              {tx.points >= 0 ? `+${tx.points}` : tx.points}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {modalOpen && editingId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[14px] border border-[#E0E0E0] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-3">
              <h2
                id="user-modal-title"
                className="text-xl font-bold text-[#202224]"
              >
                Chỉnh sửa người dùng
              </h2>
              <button
                type="button"
                disabled={saving}
                aria-label="Đóng"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F5F6FA] disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5 font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveUser} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="user-modal-fullname"
                    className="block text-sm font-semibold text-[#606060] mb-1.5"
                  >
                    Họ tên <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="user-modal-fullname"
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="user-modal-email"
                    className="block text-sm font-semibold text-[#606060] mb-1.5"
                  >
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="user-modal-email"
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="user-modal-phone"
                    className="block text-sm font-semibold text-[#606060] mb-1.5"
                  >
                    Số điện thoại
                  </label>
                  <input
                    id="user-modal-phone"
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="user-modal-status"
                    className="block text-sm font-semibold text-[#606060] mb-1.5"
                  >
                    Trạng thái
                  </label>
                  <select
                    id="user-modal-status"
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(
                        e.target.value as "INITIAL" | "ACTIVE" | "INACTIVE"
                      )
                    }
                    className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
                  >
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="INITIAL">Khởi tạo</option>
                    <option value="INACTIVE">Tạm dừng</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="user-modal-address"
                  className="block text-sm font-semibold text-[#606060] mb-1.5"
                >
                  Địa chỉ
                </label>
                <input
                  id="user-modal-address"
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
                />
              </div>

              <ImageUploadBox
                label="Ảnh đại diện"
                value={formAvatar}
                onChange={setFormAvatar}
              />

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="h-11 px-5 rounded-xl border border-[#D5D5D5] text-sm font-semibold hover:bg-[#F5F6FA] disabled:opacity-40"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 px-7 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Cập nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title="Xác nhận xóa người dùng"
        description={
          confirmState?.kind === "one"
            ? `Bạn có chắc muốn xóa người dùng "${confirmState.name}"?`
            : confirmState?.kind === "bulk"
              ? `Bạn có chắc muốn xóa ${confirmState.count} người dùng đã chọn?`
              : ""
        }
        confirmLabel="Xóa người dùng"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
