"use client";

import { AlertTriangle, CheckCircle2, Eye, Loader2, XCircle } from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import { CANCEL_REQUEST_STATUS_LABELS, type OrderDetail } from "./types";

interface OrderStatusBannersProps {
  order: OrderDetail;
  canEdit: boolean;
  processingCancelAction: "APPROVE" | "REJECT" | null;
  onCancelRequestDecision: (action: "APPROVE" | "REJECT") => void;
}

export function OrderStatusBanners({
  order,
  canEdit,
  processingCancelAction,
  onCancelRequestDecision,
}: OrderStatusBannersProps) {
  const showCancelBanner =
    order.cancelRequestStatus && order.cancelRequestStatus !== "NONE";
  const cancelBannerTone =
    order.cancelRequestStatus === "REQUESTED"
      ? "bg-red-50 border-red-300 text-[#991B1B]"
      : order.cancelRequestStatus === "APPROVED"
        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
        : "bg-[#F5F6FA] border-[#D5D5D5] text-[#202224]";

  return (
    <>
      {!canEdit && (
        <div className="rounded-xl bg-[#EAF2FF] border border-[#BFD6FF] text-[#1E40AF] px-5 py-3.5 flex items-center gap-3 text-sm font-medium">
          <Eye className="w-5 h-5 shrink-0 text-[#4880FF]" />
          <span>
            Chế độ chỉ xem: Tài khoản của bạn có quyền xem chi tiết đơn hàng và
            danh sách hành khách, không có quyền chỉnh sửa.
          </span>
        </div>
      )}

      {showCancelBanner && order.cancelRequestStatus && (
        <div
          className={`rounded-xl border px-5 py-4 space-y-3 ${cancelBannerTone}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 text-sm">
              <p className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Yêu cầu hủy / hoàn tiền từ khách hàng:{" "}
                  {CANCEL_REQUEST_STATUS_LABELS[order.cancelRequestStatus] ||
                    order.cancelRequestStatus}
                </span>
              </p>
              {order.cancelRequestReason && (
                <p className="text-xs">
                  <strong>Lý do khách gửi:</strong> {order.cancelRequestReason}
                </p>
              )}
              <div className="text-xs flex flex-wrap gap-x-4 gap-y-1">
                {order.cancelRequestedAt && (
                  <span>
                    Thời điểm gửi:{" "}
                    <strong>{formatDateTimeVN(order.cancelRequestedAt)}</strong>
                  </span>
                )}
                {typeof order.estimatedRefundAmount === "number" && (
                  <span>
                    Số tiền dự kiến hoàn:{" "}
                    <strong>
                      {formatCurrencyVND(order.estimatedRefundAmount)}
                    </strong>
                  </span>
                )}
              </div>
            </div>

            {order.cancelRequestStatus === "REQUESTED" && canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(processingCancelAction)}
                  onClick={() => onCancelRequestDecision("APPROVE")}
                  className="h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5F59] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {processingCancelAction === "APPROVE" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Chấp nhận hủy &amp; Hoàn tiền
                </button>
                <button
                  type="button"
                  disabled={Boolean(processingCancelAction)}
                  onClick={() => onCancelRequestDecision("REJECT")}
                  className="h-9 px-3.5 rounded-lg bg-white border border-red-300 hover:bg-red-100 text-[#B91C1C] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {processingCancelAction === "REJECT" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  Từ chối yêu cầu hủy
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {order.refundStatus === "REFUND_REQUIRED" && (
        <div className="rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-[#92400E] px-5 py-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]" />
          <div className="text-sm">
            <p className="font-bold">
              CẢNH BÁO HOÀN TIỀN (Late Webhook / Hết chỗ):
            </p>
            <p className="mt-0.5">
              Khách hàng đã chuyển khoản thanh toán sau khi đơn hàng bị hủy hoặc
              hết hạn giữ chỗ và tour không còn đủ chỗ để tự động duyệt lại. Vui
              lòng liên hệ hoàn tiền và cập nhật Trạng thái hoàn tiền sang{" "}
              <strong>Đã hoàn tiền</strong>.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
