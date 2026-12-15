"use client";

import { AlertTriangle, Filter, RotateCcw, Search } from "lucide-react";

interface OrdersFilterBarProps {
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  refundStatus: string;
  refundRequiredCount: number;
  startDate: string;
  endDate: string;
  search: string;
  onRefundStatusChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onPaymentMethodChange: (val: string) => void;
  onPaymentStatusChange: (val: string) => void;
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onSearchChange: (val: string) => void;
  onResetFilters: () => void;
}

export function OrdersFilterBar({
  status,
  paymentMethod,
  paymentStatus,
  refundStatus,
  refundRequiredCount,
  startDate,
  endDate,
  search,
  onRefundStatusChange,
  onStatusChange,
  onPaymentMethodChange,
  onPaymentStatusChange,
  onStartDateChange,
  onEndDateChange,
  onSearchChange,
  onResetFilters,
}: OrdersFilterBarProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onRefundStatusChange("")}
          className={`h-10 px-4 rounded-xl text-sm font-bold border transition-colors ${
            refundStatus === ""
              ? "bg-[#4880FF] text-white border-[#4880FF]"
              : "bg-white text-[#202224] border-[#E0E0E0] hover:border-[#4880FF]"
          }`}
        >
          Tất cả đơn hàng
        </button>

        <button
          type="button"
          onClick={() => onRefundStatusChange("REFUND_REQUIRED")}
          className={`h-10 px-4 rounded-xl text-sm font-bold border inline-flex items-center gap-2 transition-colors ${
            refundStatus === "REFUND_REQUIRED"
              ? "bg-[#EA0234] text-white border-[#EA0234]"
              : "bg-white text-[#B91C1C] border-[#FECACA] hover:bg-red-50"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Cần hoàn tiền</span>
          <span
            className={`min-w-[22px] h-5 px-1.5 rounded-full text-xs font-extrabold inline-flex items-center justify-center ${
              refundStatus === "REFUND_REQUIRED"
                ? "bg-white text-[#EA0234]"
                : "bg-[#EA0234] text-white"
            }`}
          >
            {refundRequiredCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onRefundStatusChange("REFUNDED")}
          className={`h-10 px-4 rounded-xl text-sm font-bold border transition-colors ${
            refundStatus === "REFUNDED"
              ? "bg-[#0F766E] text-white border-[#0F766E]"
              : "bg-white text-[#202224] border-[#E0E0E0] hover:border-[#0F766E]"
          }`}
        >
          Đã hoàn tiền
        </button>
      </div>

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo trạng thái đơn"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Trạng thái</option>
          <option value="INITIAL">Khởi tạo</option>
          <option value="APPROVED">Đã duyệt</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>

        <div className="flex items-center gap-2">
          <input
            aria-label="Từ ngày"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
          <span className="text-sm text-[#667479]">-</span>
          <input
            aria-label="Đến ngày"
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
        </div>

        <select
          aria-label="Lọc theo phương thức thanh toán"
          value={paymentMethod}
          onChange={(e) => onPaymentMethodChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Phương thức thanh toán</option>
          <option value="CASH">Tiền mặt</option>
          <option value="MOMO">Ví Momo</option>
          <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
        </select>

        <select
          aria-label="Lọc theo trạng thái thanh toán"
          value={paymentStatus}
          onChange={(e) => onPaymentStatusChange(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Trạng thái thanh toán</option>
          <option value="UNPAID">Chưa thanh toán</option>
          <option value="PAID">Đã thanh toán</option>
        </select>

        <button
          type="button"
          onClick={onResetFilters}
          className="h-10 px-3 rounded-lg text-sm font-bold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Xóa bộ lọc
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#667479] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm kiếm mã đơn, họ tên, SĐT..."
            className="h-11 w-72 sm:w-80 pl-10 pr-4 rounded-[14px] bg-white border border-[#E0E0E0] text-sm focus:outline-none focus:border-[#4880FF]"
          />
        </div>
      </div>
    </>
  );
}
