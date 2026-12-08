"use client";

import React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";
import { calculateCancellationPenalty } from "@/lib/cancellation-policy";
import { getEarliestItemDeparture, type CustomerOrder } from "./types";

interface UnpaidCancelModalProps {
  order: CustomerOrder | null;
  cancellingId: string | null;
  onConfirm: (order: CustomerOrder) => void;
  onClose: () => void;
}

export function UnpaidCancelModal({
  order,
  cancellingId,
  onConfirm,
  onClose,
}: UnpaidCancelModalProps) {
  if (!order) return null;
  const isCancelling = cancellingId === order.id;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isCancelling) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-order-dialog-title"
        className="w-full max-w-md bg-white rounded-[16px] p-6 shadow-2xl border border-subtle space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-status-danger-bg text-status-danger flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3
              id="cancel-order-dialog-title"
              className="text-[17px] font-bold text-ink tabular-nums"
            >
              Xác nhận hủy đơn #{order.code}?
            </h3>
            <p className="text-[13px] text-ink-muted mt-1">
              Đơn hàng sẽ chuyển sang trạng thái Đã hủy và hệ thống tự động hoàn
              trả số chỗ đã giữ.
            </p>
            {(order.pointsRedeemed ?? 0) > 0 && (
              <p className="text-[12px] font-semibold text-client-primary mt-1.5 tabular-nums">
                {(order.pointsRedeemed ?? 0).toLocaleString("vi-VN")} điểm đã
                quy đổi sẽ được hoàn trả lại vào ví điểm của bạn.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isCancelling}
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] border border-strong hover:bg-surface-muted text-[13px] font-semibold text-ink transition-colors disabled:opacity-60"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={isCancelling}
            onClick={() => onConfirm(order)}
            className="px-4 py-2 rounded-[8px] bg-status-danger hover:bg-status-danger/90 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            {isCancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Xác nhận hủy đơn</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface CancelRefundRequestModalProps {
  order: CustomerOrder | null;
  reason: string;
  submitting: boolean;
  error: string | null;
  onReasonChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function CancelRefundRequestModal({
  order,
  reason,
  submitting,
  error,
  onReasonChange,
  onSubmit,
  onClose,
}: CancelRefundRequestModalProps) {
  if (!order) return null;

  const earliestDep = getEarliestItemDeparture(order.items);
  const penalty = earliestDep
    ? calculateCancellationPenalty({
        departureDate: earliestDep,
        total: order.total,
      })
    : {
        allowed: false,
        daysBeforeDeparture: 0,
        penaltyPercent: 0,
        penaltyAmount: 0,
        estimatedRefundAmount: 0,
        policyTierLabel: "Chưa có ngày khởi hành",
        warningMessage:
          "Đơn hàng chưa có ngày khởi hành xác định. Vui lòng liên hệ CSKH để được hỗ trợ.",
      };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
    >
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg bg-white rounded-[16px] p-6 shadow-2xl border border-subtle space-y-4"
      >
        <div>
          <h3 className="text-[17px] font-bold text-ink tabular-nums">
            Yêu cầu hủy &amp; hoàn tiền đơn #{order.code}
          </h3>
          <p className="text-[12.5px] text-ink-muted mt-1">
            Hệ thống tự tính mức phí phạt dự kiến theo mốc ngày khởi hành (giờ
            Việt Nam).
          </p>
        </div>

        <div className="rounded-[12px] bg-surface-page border border-border-subtle p-4 space-y-1.5 text-[13px] tabular-nums">
          <div className="flex justify-between">
            <span className="text-ink-muted">Mốc áp dụng:</span>
            <strong className="text-ink">{penalty.policyTierLabel}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Số ngày trước khởi hành:</span>
            <strong className="text-ink">
              {penalty.daysBeforeDeparture !== null
                ? `${penalty.daysBeforeDeparture} ngày`
                : "Chưa xác định"}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">
              Phí phạt dự kiến ({penalty.penaltyPercent}%):
            </span>
            <strong className="text-status-danger">
              -{formatCurrencyVND(penalty.penaltyAmount)}
            </strong>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-border-subtle">
            <span className="font-semibold text-ink">
              Số tiền dự kiến hoàn:
            </span>
            <strong className="text-client-primary text-[15px]">
              {formatCurrencyVND(penalty.estimatedRefundAmount)}
            </strong>
          </div>
          {penalty.warningMessage && (
            <p className="text-[12px] text-status-warn pt-1 font-medium">
              {penalty.warningMessage}
            </p>
          )}
        </div>

        {penalty.allowed && (
          <div>
            <label className="block text-[13px] font-semibold text-ink mb-1">
              Lý do hủy tour <span className="text-status-danger">*</span>
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              maxLength={500}
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="Vui lòng nêu rõ lý do hủy hoặc nhu cầu dời lịch để CSKH hỗ trợ nhanh nhất..."
              className="w-full p-3 rounded-[9px] border border-strong text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
            />
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="text-[12.5px] text-status-danger font-medium"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] border border-strong hover:bg-surface-muted text-[13px] font-semibold text-ink"
          >
            Đóng
          </button>
          {penalty.allowed && (
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Gửi yêu cầu hủy</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
