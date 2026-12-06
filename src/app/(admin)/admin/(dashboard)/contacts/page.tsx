"use client";

import { useCallback, useEffect, useState } from "react";
import { ContactStatus, ContactType } from "@prisma/client";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Loader2,
  Mail,
  MessageSquareText,
  Phone,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import {
  CONTACT_STATUS_BADGE_CLASSES,
  CONTACT_STATUS_LABELS,
} from "@/lib/permissions";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";

interface ContactRow {
  id: string;
  type: ContactType;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  tourId: string | null;
  tourName: string | null;
  departureDate: string | null;
  guestCount: number | null;
  message: string | null;
  adminNote: string | null;
  status: ContactStatus;
  processedAt: string | null;
  createdAt: string;
}

type ConfirmAction =
  | { kind: "delete-one"; id: string; label: string }
  | { kind: "bulk-delete"; count: number }
  | null;

const TYPE_LABELS: Record<ContactType, string> = {
  TOUR_INQUIRY: "Tư vấn tour",
  CALLBACK: "Yêu cầu gọi lại",
  NEWSLETTER: "Bản tin",
};

const TYPE_BADGE_CLASSES: Record<ContactType, string> = {
  TOUR_INQUIRY: "bg-[#EAF2FF] text-[#1D4ED8]",
  CALLBACK: "bg-[#FEF3C7] text-[#B45309]",
  NEWSLETTER: "bg-[#F3F4F6] text-[#4B5563]",
};

function getContactDisplayLabel(c: ContactRow): string {
  return c.fullName || c.phone || c.email || "Liên hệ";
}

export default function AdminContactsPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("contact_view");
  const canEdit = hasPermission("contact_edit");
  const canDelete = hasPermission("contact_delete");
  const canBulk = canEdit || canDelete;

  const [items, setItems] = useState<ContactRow[]>([]);
  const [total, setTotal] = useState(0);
  const [typeCounts, setTypeCounts] = useState<Record<string, number>>({});
  const [page, setPage] = useState(1);
  const limit = 10;

  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<ConfirmAction>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [noteModalContact, setNoteModalContact] = useState<ContactRow | null>(
    null
  );
  const [adminNoteDraft, setAdminNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (typeFilter) params.set("type", typeFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/contacts?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách liên hệ");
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
      if (data.typeCounts && typeof data.typeCounts === "object") {
        setTypeCounts(data.typeCounts);
      }
      setSelectedIds([]);
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, statusFilter, startDate, endDate, debouncedSearch]);

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchContacts();
  }, [canView, fetchContacts]);

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Thông tin liên hệ" />
    );
  }

  function resetFilters() {
    setTypeFilter("");
    setStatusFilter("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  async function toggleStatus(c: ContactRow) {
    if (togglingId) return;
    setError("");
    setTogglingId(c.id);
    const nextStatus =
      c.status === ContactStatus.PROCESSED
        ? ContactStatus.NEW
        : ContactStatus.PROCESSED;
    try {
      const res = await fetch(`/api/admin/contacts/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể cập nhật trạng thái liên hệ");
        return;
      }
      setNotice(data.message);
      await fetchContacts();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setTogglingId(null);
    }
  }

  async function saveAdminNote(markProcessed: boolean) {
    if (!noteModalContact || savingNote) return;
    setSavingNote(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { adminNote: adminNoteDraft };
      if (markProcessed) {
        payload.status = ContactStatus.PROCESSED;
      }
      const res = await fetch(`/api/admin/contacts/${noteModalContact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể lưu ghi chú");
        return;
      }
      setNotice(data.message || "Đã lưu ghi chú!");
      setNoteModalContact(null);
      await fetchContacts();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setSavingNote(false);
    }
  }

  async function executeBulk(action: string) {
    setError("");
    setBulkLoading(true);
    try {
      const res = await fetch("/api/admin/contacts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selectedIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Thao tác hàng loạt thất bại");
        return;
      }
      setNotice(data.message);
      setBulkAction("");
      await fetchContacts();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkApply() {
    if (!bulkAction || selectedIds.length === 0 || bulkLoading) return;
    if (bulkAction === "DELETE") {
      setConfirmState({ kind: "bulk-delete", count: selectedIds.length });
      return;
    }
    try {
      await executeBulk(bulkAction);
    } catch {
      setError("Không thể kết nối máy chủ");
    }
  }

  async function handleConfirm() {
    if (!confirmState) return;
    setConfirmLoading(true);
    setError("");
    try {
      if (confirmState.kind === "delete-one") {
        const res = await fetch(`/api/admin/contacts/${confirmState.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.message || "Không thể xóa liên hệ");
          return;
        }
        setNotice(data.message);
        await fetchContacts();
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
  const allCount =
    (typeCounts.TOUR_INQUIRY || 0) +
    (typeCounts.CALLBACK || 0) +
    (typeCounts.NEWSLETTER || 0);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
        Thông tin liên hệ &amp; Tư vấn tour
      </h1>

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

      {/* Type Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: "", label: `Tất cả (${allCount})` },
          {
            value: ContactType.TOUR_INQUIRY,
            label: `Tư vấn tour (${typeCounts.TOUR_INQUIRY || 0})`,
          },
          {
            value: ContactType.CALLBACK,
            label: `Gọi lại (${typeCounts.CALLBACK || 0})`,
          },
          {
            value: ContactType.NEWSLETTER,
            label: `Bản tin (${typeCounts.NEWSLETTER || 0})`,
          },
        ].map((tab) => (
          <button
            key={tab.value || "ALL"}
            type="button"
            onClick={() => {
              setTypeFilter(tab.value);
              setPage(1);
            }}
            className={`h-10 px-4 rounded-xl text-sm font-bold border transition-colors ${
              typeFilter === tab.value
                ? "bg-[#4880FF] text-white border-[#4880FF]"
                : "bg-white text-[#202224] border-[#E0E0E0] hover:border-[#4880FF]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="NEW">Chưa xử lý</option>
          <option value="PROCESSED">Đã liên hệ</option>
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
        {canBulk && (
          <div className="flex items-center bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden">
            <select
              aria-label="Hành động hàng loạt"
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value)}
              className="h-11 px-4 text-sm font-semibold bg-white focus:outline-none"
            >
              <option value="">-- Hành động --</option>
              {canEdit && (
                <option value="MARK_PROCESSED">Đánh dấu đã liên hệ</option>
              )}
              {canEdit && <option value="MARK_NEW">Chuyển chưa xử lý</option>}
              {canDelete && <option value="DELETE">Xóa</option>}
            </select>
            <button
              type="button"
              onClick={handleBulkApply}
              disabled={!bulkAction || selectedIds.length === 0 || bulkLoading}
              className="h-11 px-4 border-l border-[#E0E0E0] text-sm font-bold text-[#4880FF] hover:bg-[#4880FF]/10 disabled:opacity-40"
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
            placeholder="Tìm họ tên, SĐT, email, tour..."
            className="h-11 w-72 sm:w-80 pl-10 pr-4 rounded-[14px] bg-white border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#4880FF]"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              {canBulk && (
                <th className="py-3.5 px-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả liên hệ"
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
              <th className="py-3.5 px-2.5 whitespace-nowrap">Phân loại</th>
              <th className="py-3.5 px-2.5">Khách hàng</th>
              <th className="py-3.5 px-2.5">Nội dung / Tour quan tâm</th>
              <th className="py-3.5 px-2.5 text-center whitespace-nowrap">Trạng thái</th>
              <th className="py-3.5 px-2.5 whitespace-nowrap">Ngày tạo</th>
              {(canEdit || canDelete) && (
                <th className="py-3.5 px-3 text-center whitespace-nowrap">Hành động</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td
                  colSpan={canBulk ? 7 : 6}
                  className="py-10 text-center text-[#667479]"
                >
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td
                  colSpan={canBulk ? 7 : 6}
                  className="py-10 text-center text-[#667479]"
                >
                  Không có thông tin liên hệ nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((c) => {
                const label = getContactDisplayLabel(c);
                return (
                  <tr key={c.id} className="hover:bg-[#F5F6FA]/60 align-top">
                    {canBulk && (
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Chọn liên hệ ${label}`}
                          checked={selectedIds.includes(c.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(c.id)
                                ? prev.filter((item) => item !== c.id)
                                : [...prev, c.id]
                            )
                          }
                          className="w-4 h-4 rounded accent-[#4880FF]"
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold ${
                          TYPE_BADGE_CLASSES[c.type] || TYPE_BADGE_CLASSES.NEWSLETTER
                        }`}
                      >
                        {TYPE_LABELS[c.type] || c.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs space-y-1">
                      {c.fullName && (
                        <div className="font-bold text-sm text-[#202224]">
                          {c.fullName}
                        </div>
                      )}
                      {c.phone && (
                        <div className="inline-flex items-center gap-1.5 text-[#4880FF] font-semibold">
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <a href={`tel:${c.phone}`} className="hover:underline">
                            {c.phone}
                          </a>
                        </div>
                      )}
                      {c.email && (
                        <div className="flex items-center gap-1.5 text-[#606060]">
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-medium break-all">
                            {c.email}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs space-y-1 max-w-[300px]">
                      {c.tourName && (
                        <div className="font-bold text-[#202224]">
                          Tour: {c.tourName}
                        </div>
                      )}
                      {(c.departureDate || c.guestCount) && (
                        <div className="text-[#606060]">
                          {c.departureDate
                            ? `Dự kiến đi: ${c.departureDate}`
                            : ""}
                          {c.departureDate && c.guestCount ? " • " : ""}
                          {c.guestCount ? `${c.guestCount} khách` : ""}
                        </div>
                      )}
                      {c.message && (
                        <p className="text-[#202224] line-clamp-2 leading-relaxed">
                          {c.message}
                        </p>
                      )}
                      {c.adminNote && (
                        <div className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
                          <strong>Ghi chú CSKH:</strong> {c.adminNote}
                        </div>
                      )}
                      {!c.tourName && !c.message && !c.adminNote && (
                        <span className="text-[#667479] italic">
                          Đăng ký nhận bản tin khuyến mãi
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-block whitespace-nowrap px-3 py-1 rounded-md text-xs font-bold ${
                          CONTACT_STATUS_BADGE_CLASSES[c.status]
                        }`}
                      >
                        {CONTACT_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold text-[#606060] whitespace-nowrap">
                      <div>{formatDateTimeVN(c.createdAt)}</div>
                      {c.processedAt && (
                        <div className="text-[11px] text-[#0F766E] mt-0.5">
                          XL: {formatDateTimeVN(c.processedAt)}
                        </div>
                      )}
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setNoteModalContact(c);
                                  setAdminNoteDraft(c.adminNote || "");
                                }}
                                className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] text-[#202224] hover:text-[#4880FF] text-xs font-semibold inline-flex items-center gap-1"
                                title="Ghi chú xử lý"
                              >
                                <MessageSquareText className="w-3.5 h-3.5" />
                                Ghi chú
                              </button>
                              <button
                                type="button"
                                disabled={togglingId === c.id}
                                onClick={() => void toggleStatus(c)}
                                className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                                  c.status === ContactStatus.PROCESSED
                                    ? "border-[#D5D5D5] bg-[#FAFBFD] text-[#606060] hover:bg-amber-50 hover:text-[#B45309]"
                                    : "border-[#CCFBF1] bg-[#CCFBF1] text-[#0F766E] hover:opacity-90"
                                }`}
                                title={
                                  c.status === ContactStatus.PROCESSED
                                    ? "Chuyển lại chưa xử lý"
                                    : "Đánh dấu đã liên hệ"
                                }
                              >
                                {togglingId === c.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : c.status === ContactStatus.PROCESSED ? (
                                  <Clock className="w-3.5 h-3.5" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {c.status === ContactStatus.PROCESSED
                                    ? "Chưa xử lý"
                                    : "Đã liên hệ"}
                                </span>
                              </button>
                            </>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  kind: "delete-one",
                                  id: c.id,
                                  label,
                                })
                              }
                              className="p-2 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:bg-red-50 text-[#B91C1C]"
                              title="Xóa"
                              aria-label={`Xóa liên hệ ${label}`}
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

      {/* Admin Note Modal */}
      {noteModalContact && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!savingNote) setNoteModalContact(null);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white border border-[#E0E0E0] shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#202224]">
                Ghi chú xử lý — {getContactDisplayLabel(noteModalContact)}
              </h2>
              <button
                type="button"
                disabled={savingNote}
                onClick={() => setNoteModalContact(null)}
                aria-label="Đóng"
                className="w-8 h-8 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center text-[#606060]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {noteModalContact.message && (
              <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3 text-xs text-[#202224]">
                <div className="font-bold text-[#606060] mb-1">
                  Lời nhắn của khách:
                </div>
                <p className="whitespace-pre-wrap">{noteModalContact.message}</p>
              </div>
            )}

            <div>
              <label
                htmlFor="contact-admin-note"
                className="block text-xs font-bold text-[#606060] mb-1.5"
              >
                Ghi chú nội bộ CSKH
              </label>
              <textarea
                id="contact-admin-note"
                rows={4}
                value={adminNoteDraft}
                onChange={(e) => setAdminNoteDraft(e.target.value)}
                placeholder="VD: Đã gọi báo giá lịch khởi hành 15/06, khách hẹn chốt chiều nay..."
                className="w-full p-3 rounded-xl border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingNote}
                onClick={() => void saveAdminNote(false)}
                className="h-10 px-4 rounded-xl border border-[#D5D5D5] bg-white hover:bg-[#F5F6FA] text-sm font-semibold text-[#202224] disabled:opacity-50"
              >
                Chỉ lưu ghi chú
              </button>
              <button
                type="button"
                disabled={savingNote}
                onClick={() => void saveAdminNote(true)}
                className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {savingNote && <Loader2 className="w-4 h-4 animate-spin" />}
                Lưu &amp; Đánh dấu đã liên hệ
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title="Xác nhận xóa liên hệ"
        description={
          confirmState?.kind === "delete-one"
            ? `Bạn có chắc muốn xóa liên hệ "${confirmState.label}"?`
            : confirmState?.kind === "bulk-delete"
              ? `Bạn có chắc muốn xóa ${confirmState.count} liên hệ đã chọn?`
              : ""
        }
        confirmLabel="Xóa liên hệ"
        loading={confirmLoading}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
