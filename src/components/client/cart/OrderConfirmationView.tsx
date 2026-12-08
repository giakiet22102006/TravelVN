"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Plane,
  Sparkles,
} from "lucide-react";
import { BankTransferInfoBox } from "@/components/client/BankTransferInfoBox";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import { OrderClaimBanner } from "./OrderClaimBanner";
import {
  formatCountdown,
  PAYMENT_METHOD_LABELS,
  type ClaimSuccessState,
  type CreatedOrderResponse,
} from "./types";

interface OrderConfirmationViewProps {
  order: CreatedOrderResponse;
  fallbackEmail: string;
  isAuthenticated: boolean;
  countdownMs: number;
  sandboxEnabled: boolean;
  simulatingSandbox: boolean;
  sandboxNotice: string | null;
  onSimulateSandboxPayment: () => void;
  claimToken: string | null;
  claimSuccess: ClaimSuccessState | null;
  quickRegPassword: string;
  onQuickRegPasswordChange: (value: string) => void;
  quickRegLoading: boolean;
  quickRegError: string | null;
  quickRegConflict: boolean;
  onSubmitQuickRegister: (e: React.FormEvent) => void;
}

function getConfirmationHeaderCopy(
  isPaid: boolean,
  isCancelled: boolean,
  refundStatus: string | null | undefined
) {
  if (isPaid && !isCancelled) {
    return {
      iconClass: "bg-status-success-bg text-status-success",
      title: "Thanh Toán & Xác Nhận Thành Công!",
      subtitle:
        "Hệ thống đã ghi nhận thanh toán và xuất e-Voucher điện tử cho hành trình của bạn.",
      badgeClass:
        "bg-status-success-bg border-status-success-border text-status-success",
      badgeText: "Đã thanh toán",
    };
  }
  if (isCancelled) {
    return {
      iconClass: "bg-status-danger-bg text-status-danger",
      title: "Đơn Hàng Đã Hủy / Hết Thời Gian Giữ Chỗ",
      subtitle:
        refundStatus === "REFUND_REQUIRED"
          ? "Thanh toán đến sau khi hết hạn giữ chỗ. Bộ phận CSKH VN.TRAVEL đã tiếp nhận yêu cầu hoàn tiền cho bạn."
          : "Thời gian giữ chỗ 15 phút đã kết thúc và số chỗ đã được hoàn trả.",
      badgeClass:
        "bg-status-danger-bg border-status-danger-border text-status-danger",
      badgeText: "Đã hủy",
    };
  }
  return {
    iconClass: "bg-client-soft text-client-primary",
    title: "Đặt Tour Thành Công!",
    subtitle:
      "Cảm ơn bạn đã đặt tour tại VN.TRAVEL. Vui lòng hoàn tất thanh toán để kích hoạt e-Voucher tự động.",
    badgeClass:
      "bg-status-warn-bg border-status-warn-border text-status-warn",
    badgeText: "Chờ thanh toán",
  };
}

function PendingPaymentInstructions({
  order,
  sandboxEnabled,
  simulatingSandbox,
  sandboxNotice,
  onSimulateSandboxPayment,
}: {
  order: CreatedOrderResponse;
  sandboxEnabled: boolean;
  simulatingSandbox: boolean;
  sandboxNotice: string | null;
  onSimulateSandboxPayment: () => void;
}) {
  return (
    <>
      {order.paymentMethod === "BANK_TRANSFER" && (
        <BankTransferInfoBox orderCode={order.code} amount={order.total} />
      )}
      {order.paymentMethod === "MOMO" && (
        <div className="mt-4 bg-status-warn-bg border border-status-warn-border rounded-[12px] p-4 text-[13px] text-status-warn">
          Phương thức Ví MoMo đã ngừng hỗ trợ thanh toán mới. Vui lòng liên hệ
          CSKH để chuyển sang Chuyển khoản VietQR hoặc tiền mặt cho đơn{" "}
          <strong className="tabular-nums">{order.code}</strong>.
        </div>
      )}

      {sandboxEnabled && order.paymentMethod !== "CASH" && (
        <div className="mt-4 rounded-[12px] border border-client-border bg-surface-page p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[13px] text-ink">
            <p className="font-bold text-client-primary flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>Chế độ kiểm thử thanh toán (Sandbox Webhook)</span>
            </p>
            <p className="text-ink-muted text-[12px] mt-0.5">
              Bấm nút bên cạnh để giả lập ngân hàng gửi Webhook ký HMAC xác nhận
              thanh toán ngay lập tức.
            </p>
          </div>
          <button
            type="button"
            disabled={simulatingSandbox}
            onClick={onSimulateSandboxPayment}
            className="shrink-0 px-4 py-2.5 rounded-[8px] bg-client-accent hover:bg-client-accent-hover disabled:opacity-60 text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            {simulatingSandbox && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Mô phỏng thanh toán thành công</span>
          </button>
        </div>
      )}

      {sandboxNotice && (
        <p className="mt-2 text-[12px] text-status-danger font-medium">
          {sandboxNotice}
        </p>
      )}
    </>
  );
}

function OrderSummaryDetailsGrid({ order }: { order: CreatedOrderResponse }) {
  return (
    <div className="py-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px] border-b border-subtle">
      <div>
        <span className="text-ink-muted">Khách hàng:</span>{" "}
        <strong className="text-ink">{order.fullName}</strong>
      </div>
      <div>
        <span className="text-ink-muted">Số điện thoại:</span>{" "}
        <strong className="text-ink tabular-nums">{order.phone}</strong>
      </div>
      {order.email && (
        <div>
          <span className="text-ink-muted">Email nhận e-Voucher:</span>{" "}
          <strong className="text-ink">{order.email}</strong>
        </div>
      )}
      <div>
        <span className="text-ink-muted">Phương thức thanh toán:</span>{" "}
        <strong className="text-ink">
          {PAYMENT_METHOD_LABELS[order.paymentMethod]}
        </strong>
      </div>
      {(order.discount ?? 0) > 0 && (
        <div>
          <span className="text-ink-muted">
            Giảm giá{order.couponCode ? ` (${order.couponCode})` : ""}:
          </span>{" "}
          <strong className="text-client-accent tabular-nums">
            -{formatCurrencyVND(order.discount)}
          </strong>
        </div>
      )}
      {(order.pointsDiscount ?? 0) > 0 && (
        <div>
          <span className="text-ink-muted">Giảm từ điểm thưởng:</span>{" "}
          <strong className="text-client-accent tabular-nums">
            -{formatCurrencyVND(order.pointsDiscount!)}
            {(order.pointsRedeemed ?? 0) > 0
              ? ` (${order.pointsRedeemed!.toLocaleString("vi-VN")} điểm)`
              : ""}
          </strong>
        </div>
      )}
      {(order.pointsEarned ?? 0) > 0 && (
        <div>
          <span className="text-ink-muted">Điểm thưởng nhận được:</span>{" "}
          <strong className="text-status-success tabular-nums">
            +{order.pointsEarned!.toLocaleString("vi-VN")} điểm
          </strong>
        </div>
      )}
      <div>
        <span className="text-ink-muted">Tổng thanh toán:</span>{" "}
        <strong className="text-client-accent text-[16px] tabular-nums">
          {formatCurrencyVND(order.total)}
        </strong>
      </div>
      {order.note && (
        <div className="sm:col-span-2">
          <span className="text-ink-muted">Ghi chú:</span>{" "}
          <span className="text-ink">{order.note}</span>
        </div>
      )}
    </div>
  );
}

export function OrderConfirmationView({
  order,
  fallbackEmail,
  isAuthenticated,
  countdownMs,
  sandboxEnabled,
  simulatingSandbox,
  sandboxNotice,
  onSimulateSandboxPayment,
  claimToken,
  claimSuccess,
  quickRegPassword,
  onQuickRegPasswordChange,
  quickRegLoading,
  quickRegError,
  quickRegConflict,
  onSubmitQuickRegister,
}: OrderConfirmationViewProps) {
  const isPaid = order.paymentStatus === "PAID";
  const isCancelled = order.status === "CANCELLED";
  const isAwaitingOnline =
    order.status === "INITIAL" && !isPaid && order.paymentMethod !== "CASH";
  const headerCopy = getConfirmationHeaderCopy(
    isPaid,
    isCancelled,
    order.refundStatus
  );

  const voucherHref = `/orders/${encodeURIComponent(
    order.code
  )}/voucher?phone=${encodeURIComponent(order.phone)}`;

  return (
    <div className="max-w-[900px] mx-auto px-4 py-8 sm:py-10">
      <div
        className="bg-white rounded-[16px] border border-subtle p-6 sm:p-8"
        style={{ boxShadow: "0 10px 30px rgba(22,34,41,0.06)" }}
      >
        <div className="flex flex-col items-center text-center pb-6 border-b border-subtle">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 ${headerCopy.iconClass}`}
          >
            {isCancelled ? (
              <AlertCircle className="w-9 h-9" />
            ) : (
              <CheckCircle2 className="w-9 h-9" />
            )}
          </div>

          <h1 className="text-[24px] sm:text-[28px] font-bold text-ink">
            {headerCopy.title}
          </h1>
          <p className="text-[14px] text-ink-muted mt-1.5 max-w-[540px]">
            {headerCopy.subtitle}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-client-soft border border-client-border text-client-primary text-[14px] font-bold tabular-nums">
              <span>Mã đơn hàng:</span>
              <span>{order.code}</span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-[13px] font-semibold ${headerCopy.badgeClass}`}
            >
              {headerCopy.badgeText}
            </span>

            {order.refundStatus === "REFUND_REQUIRED" && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border bg-status-warn-bg border-status-warn-border text-status-warn text-[13px] font-semibold">
                Cần hoàn tiền
              </span>
            )}
          </div>

          {isAwaitingOnline && order.expiresAt && (
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-status-warn-bg border border-status-warn-border text-status-warn text-[13px] font-semibold tabular-nums">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                Thời gian giữ chỗ còn lại:{" "}
                <strong className="text-[15px]">
                  {formatCountdown(countdownMs)}
                </strong>
              </span>
            </div>
          )}
        </div>

        <OrderSummaryDetailsGrid order={order} />

        <OrderClaimBanner
          orderCode={order.code}
          orderEmail={order.email || fallbackEmail}
          isAuthenticated={isAuthenticated}
          claimToken={claimToken}
          claimSuccess={claimSuccess}
          quickRegPassword={quickRegPassword}
          onQuickRegPasswordChange={onQuickRegPasswordChange}
          quickRegLoading={quickRegLoading}
          quickRegError={quickRegError}
          quickRegConflict={quickRegConflict}
          onSubmitQuickRegister={onSubmitQuickRegister}
        />

        {!isPaid && !isCancelled && (
          <PendingPaymentInstructions
            order={order}
            sandboxEnabled={sandboxEnabled}
            simulatingSandbox={simulatingSandbox}
            sandboxNotice={sandboxNotice}
            onSimulateSandboxPayment={onSimulateSandboxPayment}
          />
        )}

        <div className="mt-6 space-y-2.5">
          <p className="text-[14px] font-bold text-ink tabular-nums">
            Danh sách tour đã đặt ({order.items.length})
          </p>
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-page border border-subtle rounded-[10px] p-3.5 text-[13px]"
            >
              <div className="space-y-0.5">
                <p className="font-bold text-ink">{item.name}</p>
                <p className="text-ink-muted text-[12px]">
                  Khởi hành:{" "}
                  <strong className="text-ink tabular-nums">
                    {formatDateVN(item.departureDate)}
                  </strong>{" "}
                  tại{" "}
                  <strong className="text-ink">{item.departureLocation}</strong>
                  {item.departureCode && (
                    <span className="ml-2 text-client-primary font-semibold tabular-nums">
                      ({item.departureCode})
                    </span>
                  )}
                </p>
                {(item.airline || item.flightOut) && (
                  <p className="text-ink-muted text-[12px] flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5 text-client-primary" />
                    <span>
                      {item.airline}
                      {item.flightOut ? ` • Đi: ${item.flightOut}` : ""}
                      {item.flightBack ? ` • Về: ${item.flightBack}` : ""}
                    </span>
                  </p>
                )}
              </div>
              <div className="text-right space-y-0.5 shrink-0">
                <div className="text-client-primary font-semibold tabular-nums">
                  NL: {item.quantityAdult} | TE: {item.quantityChild} | EB:{" "}
                  {item.quantityBaby}
                </div>
                {(item.singleRoomCount || 0) > 0 && (
                  <div className="text-[12px] text-ink-muted tabular-nums">
                    Phụ thu phòng đơn: {item.singleRoomCount} phòng
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={voucherHref}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white font-semibold text-[14px] transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>Xem &amp; In e-Voucher (QR)</span>
          </Link>

          {isAuthenticated ? (
            <Link
              href="/account/orders"
              className="px-6 py-2.5 rounded-[8px] border border-client-primary text-client-primary hover:bg-client-soft font-semibold text-[14px] transition-colors"
            >
              Quản lý đơn hàng
            </Link>
          ) : (
            <Link
              href={
                claimToken
                  ? `/login?next=/account/orders&claimToken=${encodeURIComponent(claimToken)}`
                  : "/login?next=/account/orders"
              }
              className="px-6 py-2.5 rounded-[8px] border border-client-primary text-client-primary hover:bg-client-soft font-semibold text-[14px] transition-colors"
            >
              Đăng nhập để theo dõi đơn
            </Link>
          )}
          <Link
            href="/tours"
            className="px-6 py-2.5 rounded-[8px] border border-strong hover:border-client-primary hover:text-client-primary text-ink font-semibold text-[14px] transition-colors"
          >
            Tiếp tục khám phá Tour
          </Link>
        </div>
      </div>
    </div>
  );
}
