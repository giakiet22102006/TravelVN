"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Plane,
  Search,
  XCircle,
} from "lucide-react";
import { BankTransferInfoBox } from "@/components/client/BankTransferInfoBox";
import {
  formatCountdown,
  PAYMENT_METHOD_LABELS,
  type OrderPaymentMethodType,
} from "@/components/client/cart/types";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";

interface LookupOrderItem {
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

interface LookupOrderData {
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

function OrderLookupResultCard({
  order,
  countdownMs,
  confirmCancel,
  cancelling,
  cancelFeedback,
  onStartCancel,
  onKeepOrder,
  onConfirmCancel,
}: {
  order: LookupOrderData;
  countdownMs: number;
  confirmCancel: boolean;
  cancelling: boolean;
  cancelFeedback: string | null;
  onStartCancel: () => void;
  onKeepOrder: () => void;
  onConfirmCancel: () => void;
}) {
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

export function OrderLookupClient({ initialCode = "" }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<LookupOrderData | null>(null);
  const [countdownMs, setCountdownMs] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);

  const pollStatus = useCallback(async (target: LookupOrderData) => {
    try {
      const res = await fetch(
        `/api/client/orders/${encodeURIComponent(target.code)}/status?phone=${encodeURIComponent(target.phone)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (!data.order) return;
      setOrder((prev) => {
        if (!prev) return prev;
        const nextStatus = data.order.status;
        const nextPay = data.order.paymentStatus;
        return {
          ...prev,
          status: nextStatus,
          paymentStatus: nextPay,
          refundStatus: data.order.refundStatus,
          expiresAt: data.order.expiresAt,
          paidAt: data.order.paidAt,
          canCancel: nextStatus === "INITIAL" && nextPay === "UNPAID",
        };
      });
    } catch {
      // Transient poll errors ignored; next interval retries
    }
  }, []);

  useEffect(() => {
    if (!order) return;
    const shouldPoll =
      order.paymentMethod === "BANK_TRANSFER" &&
      order.status === "INITIAL" &&
      order.paymentStatus === "UNPAID";
    if (!shouldPoll) return;

    const timer = window.setInterval(() => {
      void pollStatus(order);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [order, pollStatus]);

  useEffect(() => {
    if (
      !order?.expiresAt ||
      order.status !== "INITIAL" ||
      order.paymentStatus === "PAID" ||
      order.paymentMethod === "CASH"
    ) {
      setCountdownMs(0);
      return;
    }
    const expiresAt = order.expiresAt;
    const update = () => {
      setCountdownMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    };
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [order?.expiresAt, order?.status, order?.paymentStatus, order?.paymentMethod]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const trimmedCode = code.trim().toUpperCase();
    const trimmedPhone = phone.trim();
    if (!trimmedCode || !trimmedPhone) {
      setError("Vui lòng nhập đầy đủ mã đơn hàng và số điện thoại đặt tour.");
      return;
    }

    setLoading(true);
    setError(null);
    setCancelFeedback(null);
    setConfirmCancel(false);

    try {
      const res = await fetch("/api/client/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmedCode, phone: trimmedPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(data.message || "Không tìm thấy đơn hàng phù hợp.");
        return;
      }
      setOrder(data.order as LookupOrderData);
    } catch {
      setError("Không thể kết nối máy chủ, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelOrder() {
    if (!order) return;
    setCancelling(true);
    setCancelFeedback(null);
    try {
      const res = await fetch(
        `/api/client/orders/${encodeURIComponent(order.code)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: order.phone }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setCancelFeedback(data.message || "Không thể hủy đơn hàng lúc này.");
        return;
      }
      setOrder((prev) =>
        prev ? { ...prev, status: "CANCELLED", canCancel: false } : prev
      );
      setConfirmCancel(false);
      setCancelFeedback(
        data.message || "Đã hủy đơn hàng và hoàn trả số chỗ thành công!"
      );
    } catch {
      setCancelFeedback("Lỗi kết nối khi hủy đơn hàng, vui lòng thử lại.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="max-w-[860px] mx-auto px-4 py-8 sm:py-12 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-[26px] sm:text-[32px] font-extrabold text-ink">
          Tra Cứu Đơn Hàng
        </h1>
        <p className="text-[14px] text-ink-muted max-w-[540px] mx-auto">
          Nhập mã đơn hàng và số điện thoại đặt tour để kiểm tra trạng thái
          thanh toán, lấy mã VietQR hoặc xem &amp; in e-Voucher điện tử.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="bg-white rounded-[16px] border border-border-subtle p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="lookup-code"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Mã đơn hàng <span className="text-status-danger">*</span>
            </label>
            <input
              id="lookup-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ví dụ: OD000012"
              className="w-full h-[44px] px-3.5 rounded-[10px] border border-border-strong text-[14px] text-ink uppercase tabular-nums focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/25"
            />
          </div>

          <div>
            <label
              htmlFor="lookup-phone"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Số điện thoại đặt tour <span className="text-status-danger">*</span>
            </label>
            <input
              id="lookup-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ví dụ: 0912345678"
              className="w-full h-[44px] px-3.5 rounded-[10px] border border-border-strong text-[14px] text-ink tabular-nums focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/25"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 p-3 rounded-[10px] bg-status-danger-bg border border-status-danger-border text-status-danger text-[13px] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full sm:w-auto px-6 h-[44px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-60 text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
          <span>{loading ? "Đang tra cứu..." : "Tra Cứu Ngay"}</span>
        </button>
      </form>

      {order && (
        <OrderLookupResultCard
          order={order}
          countdownMs={countdownMs}
          confirmCancel={confirmCancel}
          cancelling={cancelling}
          cancelFeedback={cancelFeedback}
          onStartCancel={() => setConfirmCancel(true)}
          onKeepOrder={() => setConfirmCancel(false)}
          onConfirmCancel={() => void handleCancelOrder()}
        />
      )}
    </div>
  );
}
