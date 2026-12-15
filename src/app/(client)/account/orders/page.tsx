"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PackageOpen, UserCheck } from "lucide-react";
import { useClientMeta } from "@/components/client/ClientLayoutShell";
import { AccountSidebar } from "@/components/client/AccountSidebar";
import { GuestOrderClaimCard } from "@/components/client/account/orders/GuestOrderClaimCard";
import { CustomerOrderCard } from "@/components/client/account/orders/CustomerOrderCard";
import {
  CancelRefundRequestModal,
  UnpaidCancelModal,
} from "@/components/client/account/orders/OrderCancelModals";
import {
  STATUS_TABS,
  type CustomerOrder,
} from "@/components/client/account/orders/types";

export default function CustomerOrdersPage() {
  const { currentUser, refreshUser } = useClientMeta();
  const currentUserId = currentUser?.id ?? null;
  const [statusFilter, setStatusFilter] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] =
    useState<CustomerOrder | null>(null);
  const [cancelReqOrder, setCancelReqOrder] = useState<CustomerOrder | null>(
    null
  );
  const [cancelReqReason, setCancelReqReason] = useState("");
  const [submittingCancelReq, setSubmittingCancelReq] = useState(false);
  const [cancelReqError, setCancelReqError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [claimCode, setClaimCode] = useState("");
  const [claimPhone, setClaimPhone] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimFeedback, setClaimFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!currentUserId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = statusFilter
        ? `?status=${encodeURIComponent(statusFilter)}`
        : "";
      const res = await fetch(`/api/client/account/orders${qs}`);
      if (!res.ok) {
        setOrders([]);
        return;
      }
      const data = await res.json();
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [currentUserId, statusFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (!confirmCancelOrder) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && cancellingId !== confirmCancelOrder.id) {
        setConfirmCancelOrder(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [confirmCancelOrder, cancellingId]);

  async function handleCancelOrder(order: CustomerOrder) {
    setCancellingId(order.id);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/client/account/orders/${encodeURIComponent(order.id)}/cancel`,
        { method: "PATCH" }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.message || "Không thể hủy đơn hàng",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: data.message || `Đã hủy đơn ${order.code}`,
      });
      setConfirmCancelOrder(null);
      await Promise.all([fetchOrders(), refreshUser()]);
    } catch {
      setFeedback({ type: "error", text: "Không thể kết nối máy chủ" });
    } finally {
      setCancellingId(null);
    }
  }

  async function handleSubmitCancelRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelReqOrder) return;
    setSubmittingCancelReq(true);
    setCancelReqError(null);
    try {
      const res = await fetch(
        `/api/client/account/orders/${encodeURIComponent(cancelReqOrder.id)}/cancel-request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReqReason.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setCancelReqError(data.message || "Không thể gửi yêu cầu hủy.");
        return;
      }
      setCancelReqOrder(null);
      setFeedback({
        type: "success",
        text: data.message || "Đã gửi yêu cầu hủy / hoàn tiền thành công!",
      });
      await fetchOrders();
    } catch {
      setCancelReqError("Lỗi kết nối máy chủ, vui lòng thử lại.");
    } finally {
      setSubmittingCancelReq(false);
    }
  }

  async function handleClaimOrder(e: React.FormEvent) {
    e.preventDefault();
    setClaimFeedback(null);

    const code = claimCode.trim().toUpperCase();
    const phone = claimPhone.trim();
    if (!code || !phone) {
      setClaimFeedback({
        type: "error",
        text: "Vui lòng nhập đầy đủ mã đơn hàng và số điện thoại đặt đơn.",
      });
      return;
    }

    setClaiming(true);
    try {
      const res = await fetch("/api/client/orders/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "link", orderCode: code, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setClaimFeedback({
          type: "error",
          text: data.message || "Không thể liên kết đơn hàng.",
        });
        return;
      }
      const awardedText =
        typeof data.pointsAwarded === "number" && data.pointsAwarded > 0
          ? ` (+${data.pointsAwarded.toLocaleString("vi-VN")} điểm thưởng)`
          : "";
      setClaimFeedback({
        type: "success",
        text: `${data.message || `Đã liên kết đơn #${code} vào tài khoản!`}${awardedText}`,
      });
      setClaimCode("");
      setClaimPhone("");
      await Promise.all([fetchOrders(), refreshUser()]);
    } catch {
      setClaimFeedback({ type: "error", text: "Không thể kết nối máy chủ." });
    } finally {
      setClaiming(false);
    }
  }

  if (!currentUser) {
    return (
      <div className="max-w-[680px] mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-[16px] border border-subtle p-8 shadow-sm space-y-4">
          <UserCheck className="w-12 h-12 mx-auto text-client-primary" />
          <h1 className="text-[22px] font-bold text-ink">
            Đăng nhập để xem lịch sử đặt tour
          </h1>
          <p className="text-[14px] text-ink-muted">
            Theo dõi trạng thái đơn hàng, thông tin thanh toán và lịch khởi hành
            của riêng bạn.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/login?next=/account/orders"
              className="px-6 py-2.5 rounded-[10px] bg-client-primary text-white font-semibold text-[14px] hover:bg-client-primary-hover transition-colors"
            >
              Đăng Nhập
            </Link>
            <Link
              href="/tours"
              className="px-6 py-2.5 rounded-[10px] border border-strong text-ink font-semibold text-[14px] hover:border-client-primary hover:text-client-primary transition-colors"
            >
              Khám phá Tour
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1120px] mx-auto px-4 py-8 sm:py-10">
      <h1 className="text-[24px] sm:text-[28px] font-bold text-ink mb-6">
        Đơn Hàng Của Tôi
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <AccountSidebar />
        </div>

        <div className="lg:col-span-8 space-y-5">
          <GuestOrderClaimCard
            claimCode={claimCode}
            claimPhone={claimPhone}
            claiming={claiming}
            feedback={claimFeedback}
            onCodeChange={setClaimCode}
            onPhoneChange={setClaimPhone}
            onSubmit={handleClaimOrder}
          />

          {/* Status Filter Tabs */}
          <div className="bg-white rounded-[14px] border border-subtle p-3 flex flex-wrap gap-2 shadow-sm">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-4 py-2 rounded-[8px] text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
                  statusFilter === tab.key
                    ? "bg-client-primary text-white"
                    : "bg-surface-muted text-ink hover:bg-client-soft hover:text-client-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {feedback && (
            <div
              role="alert"
              className={`p-3.5 rounded-[10px] text-[13px] font-medium ${
                feedback.type === "success"
                  ? "bg-status-success-bg text-status-success border border-status-success-border"
                  : "bg-status-danger-bg text-status-danger border border-status-danger-border"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[180px] rounded-[16px] bg-surface-muted border border-subtle animate-pulse"
                />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white rounded-[16px] border border-subtle p-12 text-center shadow-sm">
              <PackageOpen className="w-12 h-12 mx-auto text-ink-muted mb-3" />
              <p className="text-[16px] font-bold text-ink">
                Chưa có đơn hàng nào
              </p>
              <p className="text-[13px] text-ink-muted mt-1">
                Hãy khám phá các hành trình hấp dẫn của VN.TRAVEL để đặt chuyến
                đi đầu tiên nhé!
              </p>
              <Link
                href="/tours"
                className="mt-5 inline-flex items-center justify-center px-6 py-2.5 rounded-[8px] bg-client-primary text-white text-[14px] font-semibold hover:bg-client-primary-hover transition-colors"
              >
                Khám Phá Tour Ngay
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <CustomerOrderCard
                  key={order.id}
                  order={order}
                  onRequestCancel={setConfirmCancelOrder}
                  onRequestCancelRefund={(ord) => {
                    setCancelReqOrder(ord);
                    setCancelReqReason("");
                    setCancelReqError(null);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <UnpaidCancelModal
        order={confirmCancelOrder}
        cancellingId={cancellingId}
        onConfirm={(ord) => void handleCancelOrder(ord)}
        onClose={() => setConfirmCancelOrder(null)}
      />

      <CancelRefundRequestModal
        order={cancelReqOrder}
        reason={cancelReqReason}
        submitting={submittingCancelReq}
        error={cancelReqError}
        onReasonChange={setCancelReqReason}
        onSubmit={handleSubmitCancelRequest}
        onClose={() => setCancelReqOrder(null)}
      />
    </div>
  );
}
