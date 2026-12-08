"use client";

import Link from "next/link";
import { Award, Loader2, ShoppingBag, Sparkles, X } from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
} from "@/lib/permissions";
import { TIER_BADGE_CLASSES, type Customer360Detail } from "./types";

interface Customer360DrawerProps {
  open: boolean;
  loading: boolean;
  error: string;
  customer: Customer360Detail | null;
  canEdit: boolean;
  pointsDelta: string;
  pointsReason: string;
  adjustingPoints: boolean;
  pointsNotice: string;
  pointsError: string;
  onPointsDeltaChange: (value: string) => void;
  onPointsReasonChange: (value: string) => void;
  onAdjustPoints: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function Customer360Drawer({
  open,
  loading,
  error,
  customer,
  canEdit,
  pointsDelta,
  pointsReason,
  adjustingPoints,
  pointsNotice,
  pointsError,
  onPointsDeltaChange,
  onPointsReasonChange,
  onAdjustPoints,
  onClose,
}: Customer360DrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex justify-end"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!adjustingPoints) onClose();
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
            onClick={onClose}
            aria-label="Đóng"
            className="w-9 h-9 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#606060]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4880FF]" />
              Đang tải hồ sơ khách hàng...
            </div>
          ) : error || !customer ? (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 p-4 text-sm font-medium">
              {error || "Không tìm thấy hồ sơ khách hàng"}
            </div>
          ) : (
            <Customer360Content
              customer={customer}
              canEdit={canEdit}
              pointsDelta={pointsDelta}
              pointsReason={pointsReason}
              adjustingPoints={adjustingPoints}
              pointsNotice={pointsNotice}
              pointsError={pointsError}
              onPointsDeltaChange={onPointsDeltaChange}
              onPointsReasonChange={onPointsReasonChange}
              onAdjustPoints={onAdjustPoints}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface Customer360ContentProps {
  customer: Customer360Detail;
  canEdit: boolean;
  pointsDelta: string;
  pointsReason: string;
  adjustingPoints: boolean;
  pointsNotice: string;
  pointsError: string;
  onPointsDeltaChange: (value: string) => void;
  onPointsReasonChange: (value: string) => void;
  onAdjustPoints: (e: React.FormEvent) => void;
}

function Customer360Content({
  customer,
  canEdit,
  pointsDelta,
  pointsReason,
  adjustingPoints,
  pointsNotice,
  pointsError,
  onPointsDeltaChange,
  onPointsReasonChange,
  onAdjustPoints,
}: Customer360ContentProps) {
  return (
    <>
      {/* Identity & Tier */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-extrabold text-[#202224]">
            {customer.fullName}
          </h3>
          <p className="text-xs text-[#606060] mt-0.5">
            {customer.email}
            {customer.phone ? ` • ${customer.phone}` : ""}
          </p>
          <p className="text-[11px] text-[#667479] mt-0.5">
            Đăng nhập: {customer.provider || "CREDENTIALS"} • Tham gia:{" "}
            {formatDateTimeVN(customer.createdAt)}
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
            TIER_BADGE_CLASSES[customer.memberTier.tier] ||
            TIER_BADGE_CLASSES.BRONZE
          }`}
        >
          {customer.memberTier.label}
        </span>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3.5">
          <div className="text-[11px] font-semibold text-[#606060]">
            Tổng chi tiêu (LTV)
          </div>
          <div className="text-base font-extrabold text-[#202224] mt-1 tabular-nums">
            {formatCurrencyVND(customer.totalSpent)}
          </div>
          <div className="text-[11px] text-[#0F766E] mt-0.5">
            {customer.paidOrderCount} đơn đã thanh toán
          </div>
        </div>
        <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3.5">
          <div className="text-[11px] font-semibold text-[#606060]">
            Điểm khả dụng
          </div>
          <div className="text-base font-extrabold text-[#0F766E] mt-1 tabular-nums">
            {customer.loyaltyPoints.toLocaleString("vi-VN")}
          </div>
          <div className="text-[11px] text-[#606060] mt-0.5">
            ≈ {formatCurrencyVND(customer.loyaltyPoints * 1000)}
          </div>
        </div>
        <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3.5">
          <div className="text-[11px] font-semibold text-[#606060]">
            Điểm tích lũy hạng
          </div>
          <div className="text-base font-extrabold text-[#4880FF] mt-1 tabular-nums">
            {customer.lifetimePoints.toLocaleString("vi-VN")}
          </div>
          <div className="text-[11px] text-[#606060] mt-0.5">
            {customer.memberTier.pointsToNext > 0
              ? `Còn ${customer.memberTier.pointsToNext} lên hạng`
              : "Hạng cao nhất"}
          </div>
        </div>
      </div>

      {/* Goodwill Points Adjustment Form */}
      {canEdit && (
        <form
          onSubmit={onAdjustPoints}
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
                onChange={(e) => onPointsDeltaChange(e.target.value)}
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
                onChange={(e) => onPointsReasonChange(e.target.value)}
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
          <span>Đơn hàng gần đây ({customer.orders.length})</span>
        </h4>
        {customer.orders.length === 0 ? (
          <p className="text-xs text-[#667479] italic">
            Khách hàng chưa có đơn đặt tour nào.
          </p>
        ) : (
          <div className="divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
            {customer.orders.map((ord) => (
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
          Lịch sử điểm thưởng ({customer.loyaltyTransactions.length})
        </h4>
        {customer.loyaltyTransactions.length === 0 ? (
          <p className="text-xs text-[#667479] italic">
            Chưa có giao dịch điểm thưởng.
          </p>
        ) : (
          <div className="divide-y divide-[#E0E0E0] rounded-xl border border-[#E0E0E0]">
            {customer.loyaltyTransactions.map((tx) => (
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
                    tx.points >= 0 ? "text-[#0F766E]" : "text-[#B91C1C]"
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
  );
}
