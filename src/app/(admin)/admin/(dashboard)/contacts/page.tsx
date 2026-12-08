"use client";

import { useCallback, useEffect, useState } from "react";
import { ContactStatus } from "@prisma/client";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { ContactsFilterBar } from "@/components/admin/contacts/ContactsFilterBar";
import { ContactsTable } from "@/components/admin/contacts/ContactsTable";
import { ContactNoteModal } from "@/components/admin/contacts/ContactNoteModal";
import type {
  ConfirmAction,
  ContactRow,
} from "@/components/admin/contacts/types";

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
      if (markProcessed) payload.status = ContactStatus.PROCESSED;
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
  const confirmDescription =
    confirmState?.kind === "delete-one"
      ? `Bạn có chắc muốn xóa liên hệ "${confirmState.label}"?`
      : confirmState?.kind === "bulk-delete"
        ? `Bạn có chắc muốn xóa ${confirmState.count} liên hệ đã chọn?`
        : "";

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

      <ContactsFilterBar
        typeCounts={typeCounts}
        typeFilter={typeFilter}
        statusFilter={statusFilter}
        startDate={startDate}
        endDate={endDate}
        search={search}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        bulkAction={bulkAction}
        bulkLoading={bulkLoading}
        selectedCount={selectedIds.length}
        onTypeFilterChange={(val) => {
          setTypeFilter(val);
          setPage(1);
        }}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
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

      <ContactsTable
        items={items}
        loading={loading}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        selectedIds={selectedIds}
        togglingId={togglingId}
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
        onOpenNote={(c) => {
          setNoteModalContact(c);
          setAdminNoteDraft(c.adminNote || "");
        }}
        onToggleStatus={(c) => void toggleStatus(c)}
        onRequestDelete={(id, label) =>
          setConfirmState({ kind: "delete-one", id, label })
        }
        page={page}
        total={total}
        totalPages={totalPages}
        startRecord={startRecord}
        endRecord={endRecord}
        onPageChange={setPage}
      />

      <ContactNoteModal
        contact={noteModalContact}
        noteDraft={adminNoteDraft}
        saving={savingNote}
        onChangeNote={setAdminNoteDraft}
        onSave={(markProcessed) => void saveAdminNote(markProcessed)}
        onClose={() => setNoteModalContact(null)}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title="Xác nhận xóa liên hệ"
        description={confirmDescription}
        confirmLabel="Xóa liên hệ"
        loading={confirmLoading}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
