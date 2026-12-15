"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { AdminListAlerts } from "@/components/admin/AdminListAlerts";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { OrdersFilterBar } from "@/components/admin/orders/OrdersFilterBar";
import { OrdersTable } from "@/components/admin/orders/OrdersTable";
import type { OrderRow } from "@/components/admin/orders/types";

export default function AdminOrdersPage() {
  const { hasPermission } = useAdminPermissions();
  const canView = hasPermission("order_view");
  const canEdit = hasPermission("order_edit");
  const canDelete = hasPermission("order_delete");

  const [items, setItems] = useState<OrderRow[]>([]);
  const [total, setTotal] = useState(0);
  const [refundRequiredCount, setRefundRequiredCount] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 10;

  const [status, setStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [refundStatus, setRefundStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<{
    id: string;
    code: string;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) params.set("status", status);
      if (paymentMethod) params.set("paymentMethod", paymentMethod);
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (refundStatus) params.set("refundStatus", refundStatus);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách đơn hàng");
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
      setRefundRequiredCount(Number(data.refundRequiredCount || 0));
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [
    page,
    status,
    paymentMethod,
    paymentStatus,
    refundStatus,
    startDate,
    endDate,
    debouncedSearch,
  ]);

  useEffect(() => {
    if (!canView) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    fetchOrders();
  }, [canView, fetchOrders]);

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Quản lý đơn hàng" />
    );
  }

  function resetFilters() {
    setStatus("");
    setPaymentMethod("");
    setPaymentStatus("");
    setRefundStatus("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  function requestDelete(id: string, code: string) {
    setConfirmState({ id, code });
  }

  async function confirmDelete() {
    if (!confirmState) return;
    setConfirmLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/orders/${confirmState.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể xóa đơn hàng");
        return;
      }
      setNotice(data.message || "Xóa đơn hàng thành công!");
      fetchOrders();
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
      <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
        Quản lý đơn hàng
      </h1>

      <AdminListAlerts
        notice={notice}
        error={error}
        onClearNotice={() => setNotice("")}
        onClearError={() => setError("")}
      />

      <OrdersFilterBar
        status={status}
        paymentMethod={paymentMethod}
        paymentStatus={paymentStatus}
        refundStatus={refundStatus}
        refundRequiredCount={refundRequiredCount}
        startDate={startDate}
        endDate={endDate}
        search={search}
        onRefundStatusChange={(v) => {
          setRefundStatus(v);
          setPage(1);
        }}
        onStatusChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        onPaymentMethodChange={(v) => {
          setPaymentMethod(v);
          setPage(1);
        }}
        onPaymentStatusChange={(v) => {
          setPaymentStatus(v);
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
      />

      <OrdersTable
        items={items}
        loading={loading}
        canEdit={canEdit}
        canDelete={canDelete}
        onRequestDelete={requestDelete}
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
        title="Xác nhận xóa đơn hàng"
        description={
          confirmState
            ? `Bạn có chắc muốn xóa đơn hàng "${confirmState.code}"? Nếu đơn chưa hủy, số chỗ còn lại của tour sẽ được hoàn lại tự động.`
            : ""
        }
        confirmLabel="Xóa đơn hàng"
        loading={confirmLoading}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
