"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { DashboardKpiGrid } from "@/components/admin/dashboard/DashboardKpiGrid";
import { DashboardRevenueChart } from "@/components/admin/dashboard/DashboardRevenueChart";
import { DashboardRecentOrders } from "@/components/admin/dashboard/DashboardRecentOrders";
import type { DashboardData } from "@/components/admin/dashboard/types";

export default function AdminDashboardPage() {
  const { hasPermission } = useAdminPermissions();
  const canViewDashboard = hasPermission("dashboard_view");
  const canViewTrash = hasPermission("tour_trash");
  const canViewOrders = hasPermission("order_view");
  const canEditOrders = hasPermission("order_edit");

  const [requestedMonth, setRequestedMonth] = useState<string>("");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    setForbidden(false);
    try {
      const qs = requestedMonth
        ? `?month=${encodeURIComponent(requestedMonth)}`
        : "";
      const res = await fetch(`/api/admin/dashboard${qs}`);
      const json = await res.json().catch(() => null);

      if (res.status === 403) {
        setForbidden(true);
        setData(null);
        return;
      }

      if (!res.ok || !json || !json.kpis) {
        setError(
          (json && typeof json.message === "string" && json.message) ||
            "Không thể tải dữ liệu Tổng quan."
        );
        return;
      }

      setData(json as DashboardData);
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [requestedMonth]);

  useEffect(() => {
    if (!canViewDashboard) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    loadDashboard();
  }, [canViewDashboard, loadDashboard, reloadTick]);

  if (forbidden) {
    return (
      <AdminForbiddenCard
        title="Bạn không có quyền xem trang Tổng quan"
        description="Tài khoản quản trị của bạn chưa được cấp quyền xem báo cáo Tổng quan. Vui lòng sử dụng menu bên trái hoặc liên hệ Quản trị viên."
      />
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-8 sm:p-12 flex flex-col items-center justify-center text-center min-h-[360px] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#B91C1C] flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-[#202224]">
            Tải trang Tổng quan thất bại
          </h1>
          <p className="text-sm text-[#606060]">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadTick((n) => n + 1)}
          className="h-10 px-5 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          Tải lại
        </button>
      </div>
    );
  }

  const activeMonth = requestedMonth || data?.selectedMonth || "";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          Tổng quan
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {canViewTrash && (
            <Link
              href="/admin/tours/trash"
              className="px-4 py-2 rounded-lg bg-white border border-[#D5D5D5] text-sm font-semibold text-[#B91C1C] hover:border-[#B91C1C] inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Thùng rác tour
            </Link>
          )}
          {canViewOrders && (
            <Link
              href="/admin/orders"
              className="px-4 py-2 rounded-lg bg-[#4880FF] text-white text-sm font-semibold hover:bg-[#3a6ce0]"
            >
              Quản lý đơn hàng
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-semibold flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="text-xs font-bold underline shrink-0"
          >
            Tải lại
          </button>
        </div>
      )}

      {data && data.kpis.refundRequiredCount > 0 && (
        <div className="rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-[#92400E] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#D97706]" />
            <span>
              Có <strong>{data.kpis.refundRequiredCount}</strong> đơn hàng đang
              cần xử lý hoàn tiền.
            </span>
          </div>
          {canViewOrders && (
            <Link
              href="/admin/orders"
              className="px-3.5 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold transition-colors"
            >
              Kiểm tra đơn cần hoàn tiền
            </Link>
          )}
        </div>
      )}

      <DashboardKpiGrid data={data} />

      <DashboardRevenueChart
        data={data}
        loading={loading}
        activeMonth={activeMonth}
        hoveredIdx={hoveredIdx}
        onSelectMonth={setRequestedMonth}
        onHoverIdx={setHoveredIdx}
      />

      <DashboardRecentOrders
        recentOrders={data?.recentOrders || []}
        canViewOrders={canViewOrders}
        canEditOrders={canEditOrders}
      />
    </div>
  );
}
