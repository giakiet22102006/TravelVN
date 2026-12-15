"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, Search } from "lucide-react";
import {
  OrderLookupResultCard,
  type LookupOrderData,
} from "@/components/client/orders/OrderLookupResultCard";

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
