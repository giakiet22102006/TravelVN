"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  FileText,
  MapPin,
  Plane,
  Sparkles,
  XCircle,
} from "lucide-react";
import { BankTransferInfoBox } from "@/components/client/BankTransferInfoBox";
import { SmartImage } from "@/components/client/SmartImage";
import {
  formatCurrencyVND,
  formatDateTimeVN,
  formatDateVN,
} from "@/lib/format";
import {
  CANCEL_REQUEST_BADGES,
  PAYMENT_LABELS,
  STATUS_BADGES,
  type CustomerOrder,
  type CustomerOrderItem,
} from "./types";

interface CustomerOrderCardProps {
  order: CustomerOrder;
  onRequestCancel: (order: CustomerOrder) => void;
  onRequestCancelRefund: (order: CustomerOrder) => void;
}

function OrderHeaderBadges({ order }: { order: CustomerOrder }) {
  const badge = STATUS_BADGES[order.status];
  const cancelReqBadge =
    order.cancelRequestStatus && order.cancelRequestStatus !== "NONE"
      ? CANCEL_REQUEST_BADGES[order.cancelRequestStatus]
      : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[16px] font-bold text-client-primary tabular-nums">
        #{order.code}
      </span>
      <span
        className={`inline-flex items-center h-6 text-[12px] font-semibold leading-none px-2.5 rounded-full border ${badge.cls}`}
      >
        {badge.label}
      </span>
      {order.refundStatus === "REFUND_REQUIRED" && (
        <span className="inline-flex items-center h-6 text-[12px] font-semibold leading-none px-2.5 rounded-full border bg-status-warn-bg text-status-warn border-status-warn-border">
          Cần hoàn tiền
        </span>
      )}
      {order.refundStatus === "REFUNDED" && (
        <span className="inline-flex items-center h-6 text-[12px] font-semibold leading-none px-2.5 rounded-full border bg-status-success-bg text-status-success border-status-success-border">
          Đã hoàn tiền
        </span>
      )}
      {cancelReqBadge && (
        <span
          className={`inline-flex items-center h-6 text-[12px] font-semibold leading-none px-2.5 rounded-full border ${cancelReqBadge.cls}`}
        >
          {cancelReqBadge.label}
        </span>
      )}
      {(order.pointsEarned ?? 0) > 0 && (
        <span className="inline-flex items-center gap-1 h-6 text-[12px] font-semibold leading-none px-2.5 rounded-full border bg-status-success-bg text-status-success border-status-success-border tabular-nums">
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>
            +{(order.pointsEarned ?? 0).toLocaleString("vi-VN")} điểm thưởng
          </span>
        </span>
      )}
    </div>
  );
}

function OrderItemSummary({ item }: { item: CustomerOrderItem }) {
  const flightSuffix = item.flightOut
    ? ` • ${item.flightOut}${item.flightBack ? ` / ${item.flightBack}` : ""}`
    : "";

  return (
    <div className="flex flex-col sm:flex-row gap-3.5 bg-surface-page border border-subtle rounded-[12px] p-3">
      <div className="relative w-full sm:w-[115px] aspect-[16/10] rounded-[8px] overflow-hidden shrink-0 bg-surface-muted">
        <SmartImage
          src={item.avatar}
          alt={item.name}
          targetWidth={500}
          quality={85}
          sizes="140px"
          className="object-cover"
        />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        {item.tour?.slug ? (
          <Link
            href={`/tours/${item.tour.slug}`}
            className="text-[14px] font-bold text-ink hover:text-client-primary transition-colors line-clamp-2"
          >
            {item.name}
          </Link>
        ) : (
          <p className="text-[14px] font-bold text-ink line-clamp-2">
            {item.name}
          </p>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-muted tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-client-primary" />
            {formatDateVN(item.departureDate)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-client-primary" />
            {item.departureLocation}
          </span>
          {item.departureCode && (
            <span className="font-semibold text-client-primary">
              Mã lịch: {item.departureCode}
            </span>
          )}
        </div>
        {(item.airline || item.flightOut) && (
          <p className="text-[12px] text-ink-muted inline-flex items-center gap-1.5">
            <Plane className="w-3.5 h-3.5 text-client-primary" />
            <span>
              {item.airline}
              {flightSuffix}
            </span>
          </p>
        )}
        <p className="text-[12px] font-semibold text-client-primary tabular-nums">
          Người lớn: {item.quantityAdult} • Trẻ em: {item.quantityChild} • Em
          bé: {item.quantityBaby}
          {(item.singleRoomCount || 0) > 0
            ? ` • Phòng đơn: ${item.singleRoomCount}`
            : ""}
        </p>
      </div>
    </div>
  );
}

function OrderCardDiscounts({ order }: { order: CustomerOrder }) {
  const redeemed = order.pointsRedeemed ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {order.couponCode && (
        <span className="tabular-nums">
          Mã giảm: <strong className="text-ink">{order.couponCode}</strong> (
          <span className="text-client-accent font-semibold">
            -{formatCurrencyVND(order.discount)}
          </span>
          )
        </span>
      )}
      {redeemed > 0 && (
        <span className="text-client-accent font-semibold tabular-nums">
          Đổi {redeemed.toLocaleString("vi-VN")} điểm (-
          {formatCurrencyVND(order.pointsDiscount ?? redeemed * 1000)})
        </span>
      )}
    </div>
  );
}

export function CustomerOrderCard({
  order,
  onRequestCancel,
  onRequestCancelRefund,
}: CustomerOrderCardProps) {
  const isUnpaidActive =
    order.paymentStatus === "UNPAID" && order.status !== "CANCELLED";
  const canSelfCancel =
    order.status === "INITIAL" && order.paymentStatus === "UNPAID";
  const canRequestRefund =
    order.status !== "CANCELLED" &&
    (order.paymentStatus === "PAID" || order.status === "APPROVED") &&
    order.cancelRequestStatus !== "REQUESTED";

  return (
    <div className="bg-white rounded-[16px] border border-subtle p-5 shadow-sm space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-subtle">
        <div>
          <OrderHeaderBadges order={order} />
          <p className="text-[12px] text-ink-muted mt-0.5 tabular-nums">
            Đặt lúc: {formatDateTimeVN(order.createdAt)} • Thanh toán:{" "}
            <strong className="text-ink">
              {PAYMENT_LABELS[order.paymentMethod]}
            </strong>{" "}
            (
            {order.paymentStatus === "PAID"
              ? "Đã thanh toán"
              : "Chưa thanh toán"}
            )
          </p>
        </div>

        <div className="text-right">
          <p className="text-[12px] text-ink-muted">Tổng tiền</p>
          <p className="text-[18px] font-extrabold text-client-accent tabular-nums">
            {formatCurrencyVND(order.total)}
          </p>
        </div>
      </div>

      {/* Items */}
      <div className="space-y-3">
        {order.items.map((item) => (
          <OrderItemSummary key={item.id} item={item} />
        ))}
      </div>

      {isUnpaidActive && order.paymentMethod === "BANK_TRANSFER" && (
        <BankTransferInfoBox orderCode={order.code} amount={order.total} />
      )}

      {isUnpaidActive && order.paymentMethod === "MOMO" && (
        <div className="mt-3 bg-status-warn-bg border border-status-warn-border rounded-[10px] p-3.5 text-[12.5px] text-status-warn">
          Phương thức Ví MoMo đã ngừng hỗ trợ thanh toán mới. Vui lòng liên hệ
          CSKH để được hỗ trợ chuyển đổi phương thức thanh toán cho đơn{" "}
          <strong className="tabular-nums">{order.code}</strong>.
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] text-ink-muted">
        <OrderCardDiscounts order={order} />

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/orders/${encodeURIComponent(order.code)}/voucher`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-client-border bg-client-soft text-client-primary hover:bg-client-border/40 font-semibold text-[13px] transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>Xem e-Voucher</span>
          </Link>

          {canSelfCancel && (
            <button
              type="button"
              onClick={() => onRequestCancel(order)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-status-danger-border text-status-danger hover:bg-status-danger-bg hover:text-status-danger font-semibold text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger/40"
            >
              <XCircle className="w-4 h-4" />
              <span>Hủy đơn hàng</span>
            </button>
          )}

          {canRequestRefund && (
            <button
              type="button"
              onClick={() => onRequestCancelRefund(order)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-status-warn-border text-status-warn hover:bg-status-warn-bg font-semibold text-[13px] transition-colors"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Yêu cầu hủy / hoàn tiền</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
