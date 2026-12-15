"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Clock, FileText, Loader2, Plane, XCircle } from "lucide-react";
import { BankTransferInfoBox } from "@/components/client/BankTransferInfoBox";
import {
  formatCountdown,
  PAYMENT_METHOD_LABELS,
  type OrderPaymentMethodType,
} from "@/components/client/cart/types";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";

export interface LookupOrderItem {
  id: string;
  departureCode?: string | null;
  airline?: string | null;
  flightOut?: string | null;
  flightBack?: string | null;
  name: string;
  departureDate: string | null;
  departureLocation: string;
  quantityAdult: number;
  quantityChild: number;
  quantityBaby: number;
  singleRoomCount?: number;
}

export interface LookupOrderData {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  email: string | null;
  note: string | null;
  status: "INITIAL" | "APPROVED" | "CANCELLED";
  paymentStatus: "UNPAID" | "PAID";
  refundStatus: "NONE" | "REFUND_REQUIRED" | "REFUNDED";
  paymentMethod: OrderPaymentMethodType;
  subTotal: number;
  discount: number;
  couponCode: string | null;
  total: number;
  expiresAt: string | null;
  paidAt: string | null;
  canCancel: boolean;
  voucherUrl: string;
  items: LookupOrderItem[];
}

function getStatusBadge(order: LookupOrderData): { label: string; cls: string } {
  if (order.status === "CANCELLED") {
    return {
      label: "Đã hủy",
      cls: "bg-status-danger-bg border-status-danger-border text-status-danger",
    };
  }
  if (order.paymentStatus === "PAID") {
    return {
      label: "Đã thanh toán",
      cls: "bg-status-success-bg border-status-success-border text-status-success",
    };
  }
  return {
    label: "Chờ thanh toán",
    cls: "bg-status-warn-bg border-status-warn-border text-status-warn",
  };
}

interface OrderLookupResultCardProps {
  order: LookupOrderData;
  countdownMs: number;
  confirmCancel: boolean;
  cancelling: boolean;
  cancelFeedback: string | null;
  onStartCancel: () => void;
  onKeepOrder: () => void;
  onConfirmCancel: () => void;
}

export function OrderLookupResultCard({
  order,
  countdownMs,
  confirmCancel,
  cancelling,
  cancelFeedback,
  onStartCancel,
  onKeepOrder,
  onConfirmCancel,
}: OrderLookupResultCardProps) {
  const badge = getStatusBadge(order);
  const showBankTransfer =
    order.paymentMethod === "BANK_TRANSFER" &&
    order.status === "INITIAL" &&
    order.paymentStatus === "UNPAID";

  return (
    <div className="bg-white rounded-[16px] border border-border-subtle p-5 sm:p-7 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-subtle">
        <div>
          <p className="text-[12px] text-ink-muted">Mã đơn hàng</p>
          <p className="text-[20px] font-extrabold text-client-primary tabular-nums">
            {order.code}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12.5px] font-semibold ${badge.cls}`}
          >
            {order.paymentStatus === "PAID" && order.status !== "CANCELLED" ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : null}
            <span>{badge.label}</span>
          </span>
          {order.refundStatus === "REFUND_REQUIRED" && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-full border bg-status-warn-bg border-status-warn-border text-status-warn text-[12.5px] font-semibold">
              Cần hoàn tiền
            </span>
          )}
        </div>
      </div>

      {showBankTransfer && order.expiresAt && (
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-status-warn-bg border border-status-warn-border text-status-warn text-[13px] font-semibold tabular-nums">
          <Clock className="w-4 h-4 shrink-0" />
          <span>
            Thời gian giữ chỗ còn lại:{" "}
            <strong className="text-[15px]">
              {formatCountdown(countdownMs)}
            </strong>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13.5px]">
        <div>
          <span className="text-ink-muted">Khách hàng:</span>{" "}
          <strong className="text-ink">{order.fullName}</strong>
        </div>
        <div>
          <span className="text-ink-muted">Số điện thoại:</span>{" "}
          <strong className="text-ink tabular-nums">{order.phone}</strong>
        </div>
        <div>
          <span className="text-ink-muted">Thanh toán:</span>{" "}
          <strong className="text-ink">
            {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          </strong>
        </div>
        <div>
          <span className="text-ink-muted">Tổng thanh toán:</span>{" "}
          <strong className="text-client-accent text-[15px] tabular-nums">
            {formatCurrencyVND(order.total)}
          </strong>
        </div>
      </div>

      {showBankTransfer && (
        <BankTransferInfoBox orderCode={order.code} amount={order.total} />
      )}

      <div className="space-y-2">
        <p className="text-[13.5px] font-bold text-ink">
          Hành trình đã đặt ({order.items.length})
        </p>
        {order.items.map((item) => (
          <div
            key={item.id}
            className="p-3.5 rounded-[10px] bg-surface-page border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
          >
            <div className="space-y-0.5">
              <p className="font-bold text-ink">{item.name}</p>
              <p className="text-[12px] text-ink-muted">
                Khởi hành:{" "}
                <strong className="text-ink tabular-nums">
                  {formatDateVN(item.departureDate)}
                </strong>{" "}
                tại <strong className="text-ink">{item.departureLocation}</strong>
                {item.departureCode ? ` (${item.departureCode})` : ""}
              </p>
              {(item.airline || item.flightOut) && (
                <p className="text-[12px] text-ink-muted inline-flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-client-primary" />
                  <span>
                    {item.airline}
                    {item.flightOut ? ` · Đi: ${item.flightOut}` : ""}
                    {item.flightBack ? ` · Về: ${item.flightBack}` : ""}
                  </span>
                </p>
              )}
            </div>
            <div className="text-right text-client-primary font-semibold tabular-nums shrink-0">
              NL: {item.quantityAdult} | TE: {item.quantityChild} | EB:{" "}
              {item.quantityBaby}
            </div>
          </div>
        ))}
      </div>

      {cancelFeedback && (
        <div className="p-3 rounded-[10px] bg-client-soft border border-client-border text-client-primary text-[13px] font-medium">
          {cancelFeedback}
        </div>
      )}

      {confirmCancel && order.canCancel && (
        <div className="p-4 rounded-[12px] bg-status-danger-bg border border-status-danger-border space-y-3">
          <p className="text-[13.5px] font-semibold text-status-danger">
            Xác nhận hủy đơn hàng {order.code}? Số chỗ đã giữ sẽ được hoàn trả
            ngay lập tức.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={cancelling}
              onClick={onConfirmCancel}
              className="px-4 h-9 rounded-[8px] bg-status-danger text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {cancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Xác nhận hủy đơn</span>
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={onKeepOrder}
              className="px-4 h-9 rounded-[8px] bg-white border border-border-strong text-ink text-[13px] font-semibold"
            >
              Giữ lại đơn
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Link
          href={order.voucherUrl}
          className="inline-flex items-center gap-2 px-5 h-[42px] rounded-[9px] bg-client-primary hover:bg-client-primary-hover text-white text-[13.5px] font-semibold transition-colors"
        >
          <FileText className="w-4 h-4" />
          <span>Xem &amp; In e-Voucher</span>
        </Link>

        {order.canCancel && !confirmCancel && (
          <button
            type="button"
            onClick={onStartCancel}
            className="inline-flex items-center gap-1.5 px-4 h-[42px] rounded-[9px] border border-status-danger text-status-danger hover:bg-status-danger-bg text-[13.5px] font-semibold transition-colors"
          >
            <XCircle className="w-4 h-4" />
            <span>Hủy đơn chưa thanh toán</span>
          </button>
        )}
      </div>
    </div>
  );
}
