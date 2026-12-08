"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { ReviewsFilterBar } from "@/components/admin/reviews/ReviewsFilterBar";
import { ReviewsTable } from "@/components/admin/reviews/ReviewsTable";
import { ReviewReplyModal } from "@/components/admin/reviews/ReviewReplyModal";
import type { AdminReviewRow } from "@/components/admin/reviews/types";

export default function AdminReviewsPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("review_view");
  const canEdit = hasPermission("review_edit");
  const canDelete = hasPermission("review_delete");
  const canBulk = canEdit || canDelete;

  const [items, setItems] = useState<AdminReviewRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 12;

  const [ratingFilter, setRatingFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<
    | { kind: "one"; item: AdminReviewRow }
    | { kind: "bulk"; count: number }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [replyingItem, setReplyingItem] = useState<AdminReviewRow | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [savingReply, setSavingReply] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!replyingItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !savingReply) {
        setReplyingItem(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [replyingItem, savingReply]);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (ratingFilter) params.set("rating", ratingFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/reviews?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách đánh giá");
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
  }, [page, ratingFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchReviews();
  }, [canView, fetchReviews]);

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Quản lý đánh giá" />
    );
  }

  function resetFilters() {
    setRatingFilter("");
    setStatusFilter("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  async function toggleStatus(item: AdminReviewRow) {
    if (togglingId) return;
    setError("");
    setTogglingId(item.id);
    const nextStatus = item.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      const res = await fetch(`/api/admin/reviews/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể cập nhật trạng thái đánh giá");
        return;
      }
      setNotice(data.message || "Đã cập nhật trạng thái đánh giá");
      void fetchReviews();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleSaveReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyingItem) return;
    setError("");
    setSavingReply(true);
    try {
      const res = await fetch(`/api/admin/reviews/${replyingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminReply: replyDraft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể lưu phản hồi");
        return;
      }
      setNotice(data.message || "Đã lưu phản hồi đánh giá");
      setReplyingItem(null);
      setReplyDraft("");
      void fetchReviews();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setSavingReply(false);
    }
  }

  async function handleRegenerateSummary(tourId: string, tourName: string) {
    if (regeneratingId) return;
    setError("");
    setRegeneratingId(tourId);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REGENERATE_SUMMARY", tourId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotice(`Đã làm mới Tóm tắt AI cho tour "${tourName}"!`);
      } else {
        setError(data.message || "Không thể làm mới Tóm tắt AI");
      }
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setRegeneratingId(null);
    }
  }

  async function executeBulk(action: string) {
    setError("");
    setBulkLoading(true);
    try {
      const res = await fetch("/api/admin/reviews", {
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
      void fetchReviews();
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
        const res = await fetch(`/api/admin/reviews/${confirmState.item.id}`, {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.message || "Không thể xóa đánh giá");
          return;
        }
        setNotice(data.message);
        void fetchReviews();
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
      ? `Bạn có chắc muốn xóa đánh giá của khách "${confirmState.item.user.fullName}"?`
      : confirmState?.kind === "bulk"
        ? `Bạn có chắc muốn xóa ${confirmState.count} đánh giá đã chọn?`
        : "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          Quản lý đánh giá &amp; bình luận
        </h1>
        <p className="text-sm text-[#667479] mt-1">
          Theo dõi đánh giá thực tế, phản hồi khách hàng và đồng bộ AI Tóm tắt
          tour.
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

      <ReviewsFilterBar
        ratingFilter={ratingFilter}
        statusFilter={statusFilter}
        search={search}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        bulkAction={bulkAction}
        bulkLoading={bulkLoading}
        selectedCount={selectedIds.length}
        startRecord={startRecord}
        endRecord={endRecord}
        total={total}
        onRatingFilterChange={(val) => {
          setRatingFilter(val);
          setPage(1);
        }}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        onSearchChange={setSearch}
        onResetFilters={resetFilters}
        onBulkActionChange={setBulkAction}
        onBulkApply={() => void handleBulkApply()}
      />

      <ReviewsTable
        items={items}
        loading={loading}
        canBulk={canBulk}
        canEdit={canEdit}
        canDelete={canDelete}
        selectedIds={selectedIds}
        togglingId={togglingId}
        regeneratingId={regeneratingId}
        page={page}
        totalPages={totalPages}
        onSelectAll={(checked) =>
          setSelectedIds(checked ? items.map((i) => i.id) : [])
        }
        onToggleSelect={(id, checked) =>
          setSelectedIds((prev) =>
            checked ? [...prev, id] : prev.filter((item) => item !== id)
          )
        }
        onOpenReply={(item) => {
          setReplyingItem(item);
          setReplyDraft(item.adminReply || "");
        }}
        onToggleStatus={(item) => void toggleStatus(item)}
        onRegenerateSummary={(tourId, tourName) =>
          void handleRegenerateSummary(tourId, tourName)
        }
        onDelete={(item) => setConfirmState({ kind: "one", item })}
        onPageChange={setPage}
      />

      <ReviewReplyModal
        item={replyingItem}
        replyDraft={replyDraft}
        saving={savingReply}
        onChangeDraft={setReplyDraft}
        onSubmit={handleSaveReply}
        onClose={() => setReplyingItem(null)}
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title="Xác nhận xóa đánh giá"
        description={confirmDescription}
        confirmLabel="Xóa đánh giá"
        loading={confirmLoading}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
