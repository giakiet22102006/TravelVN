"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  Mail,
  Plane,
  Users,
  XCircle,
} from "lucide-react";
import {
  CancelRequestStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import { formatCurrencyVND, formatDateTimeVN, formatDateVN } from "@/lib/format";
import type { OrderPassengerInput } from "@/types/ota";

interface OrderDetailItem {
  id: string;
  departureCode?: string | null;
  airline?: string | null;
  flightOut?: string | null;
  flightBack?: string | null;
  name: string;
  avatar: string | null;
  departureDate: string | null;
  departureLocation: string;
  quantityAdult: number;
  priceNewAdult: number;
  quantityChild: number;
  priceNewChild: number;
  quantityBaby: number;
  priceNewBaby: number;
  singleRoomCount?: number;
  singleRoomSurcharge?: number;
  passengers?: OrderPassengerInput[] | unknown;
}

interface VatInvoiceInfo {
  companyName?: string;
  taxCode?: string;
  companyAddress?: string;
  invoiceEmail?: string;
}

interface OrderDetail {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  email: string | null;
  note: string | null;
  subTotal: number;
  discount: number;
  couponCode: string | null;
  total: number;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  refundStatus: RefundStatus;
  status: OrderStatus;
  paymentRef?: string | null;
  paidAt?: string | null;
  expiresAt?: string | null;
  cancelReason?: string | null;
  vatInvoice?: VatInvoiceInfo | null;
  cancelRequestStatus?: CancelRequestStatus;
  cancelRequestReason?: string | null;
  cancelRequestedAt?: string | null;
  estimatedRefundAmount?: number | null;
  updatedBy?: { id: string; fullName: string } | null;
  createdAt: string;
  items: OrderDetailItem[];
}

const CANCEL_REASON_LABELS: Record<string, string> = {
  HOLD_EXPIRED: "Hết hạn giữ chỗ thanh toán (HOLD_EXPIRED)",
  ADMIN_CANCELLED: "Quản trị viên hủy đơn (ADMIN_CANCELLED)",
  USER_CANCELLED: "Khách hàng hủy đơn (USER_CANCELLED)",
  CUSTOMER_CANCEL_APPROVED: "Đã duyệt yêu cầu hủy của khách (CUSTOMER_CANCEL_APPROVED)",
};

const CANCEL_REQUEST_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "Đang chờ duyệt hủy",
  APPROVED: "Đã chấp nhận hủy & hoàn tiền",
  REJECTED: "Đã từ chối yêu cầu hủy",
};

function formatCancelReason(reason?: string | null): string {
  if (!reason) return "—";
  return CANCEL_REASON_LABELS[reason] || reason;
}

const GENDER_LABELS: Record<string, string> = {
  MALE: "Nam",
  FEMALE: "Nữ",
  OTHER: "Khác",
};

const TIER_LABELS: Record<string, string> = {
  ADULT: "Người lớn",
  CHILD: "Trẻ em",
  BABY: "Em bé",
};

export function OrderEditForm({
  id,
  canEdit = true,
}: {
  id: string;
  canEdit?: boolean;
}) {
  const router = useRouter();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("UNPAID");
  const [refundStatus, setRefundStatus] = useState<RefundStatus>("NONE");
  const [status, setStatus] = useState<OrderStatus>("INITIAL");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resendingVoucher, setResendingVoucher] = useState(false);
  const [processingCancelAction, setProcessingCancelAction] = useState<
    "APPROVE" | "REJECT" | null
  >(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    fetch(`/api/admin/orders/${id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Không tìm thấy đơn hàng");
        if (!active) return;
        const ord: OrderDetail = data.item;
        setOrder(ord);
        setFullName(ord.fullName);
        setPhone(ord.phone);
        setEmail(ord.email || "");
        setNote(ord.note || "");
        setPaymentMethod(ord.paymentMethod);
        setPaymentStatus(ord.paymentStatus);
        setRefundStatus(ord.refundStatus || "NONE");
        setStatus(ord.status);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Không thể tải đơn hàng"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          email: email.trim() || null,
          note: note || null,
          paymentMethod,
          paymentStatus,
          refundStatus,
          status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể cập nhật đơn hàng");
        return;
      }
      setNotice(data.message || "Cập nhật đơn hàng thành công!");
      if (data.item) {
        setOrder((prev) => ({
          ...prev,
          ...data.item,
          updatedBy: data.item.updatedBy ?? prev?.updatedBy ?? null,
        }));
      }
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVoucher() {
    if (!canEdit || resendingVoucher || !order?.email?.trim()) return;
    setError("");
    setNotice("");
    setResendingVoucher(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}/resend-voucher`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể gửi lại e-Voucher");
        return;
      }
      setNotice(data.message || "Đã gửi lại e-Voucher thành công!");
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setResendingVoucher(false);
    }
  }

  async function handleCancelRequestDecision(action: "APPROVE" | "REJECT") {
    if (!canEdit || processingCancelAction) return;
    setError("");
    setNotice("");
    setProcessingCancelAction(action);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cancelRequestAction: action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể xử lý yêu cầu hủy đơn");
        return;
      }
      setNotice(data.message || "Đã xử lý yêu cầu hủy đơn!");
      if (data.item) {
        const nextOrd = data.item as OrderDetail;
        setOrder((prev) => ({
          ...prev,
          ...nextOrd,
          updatedBy: nextOrd.updatedBy ?? prev?.updatedBy ?? null,
        }));
        setStatus(nextOrd.status);
        setRefundStatus(nextOrd.refundStatus);
      }
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setProcessingCancelAction(null);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-10 text-center text-sm text-[#667479]">
        Đang tải thông tin đơn hàng...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-10 text-center space-y-4">
        <p className="text-base font-bold text-[#B91C1C]">
          {error || "Đơn hàng không tồn tại"}
        </p>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#4880FF] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  const allPassengers = order.items.flatMap((it) => {
    if (!Array.isArray(it.passengers)) return [];
    return (it.passengers as OrderPassengerInput[]).map((p) => ({
      ...p,
      tourName: it.name,
    }));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          Đơn hàng: {order.code}
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/orders/${encodeURIComponent(order.code)}/voucher`}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-4 rounded-xl border border-[#D5D5D5] bg-white hover:border-[#4880FF] text-sm font-bold text-[#202224] inline-flex items-center gap-2 transition-colors"
          >
            <FileText className="w-4 h-4 text-[#4880FF]" />
            Xem/In e-Voucher
          </Link>
          {canEdit && (
            <button
              type="button"
              disabled={resendingVoucher || !order.email?.trim()}
              onClick={() => void handleResendVoucher()}
              title={
                order.email?.trim()
                  ? `Gửi lại e-Voucher tới ${order.email}`
                  : "Đơn hàng chưa có email khách hàng"
              }
              className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              {resendingVoucher ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mail className="w-4 h-4" />
              )}
              Gửi lại e-Voucher
            </button>
          )}
        </div>
      </div>

      {!canEdit && (
        <div className="rounded-xl bg-[#EAF2FF] border border-[#BFD6FF] text-[#1E40AF] px-5 py-3.5 flex items-center gap-3 text-sm font-medium">
          <Eye className="w-5 h-5 shrink-0 text-[#4880FF]" />
          <span>
            Chế độ chỉ xem: Tài khoản của bạn có quyền xem chi tiết đơn hàng và
            danh sách hành khách, không có quyền chỉnh sửa.
          </span>
        </div>
      )}

      {order.cancelRequestStatus && order.cancelRequestStatus !== "NONE" && (
        <div
          className={`rounded-xl border px-5 py-4 space-y-3 ${
            order.cancelRequestStatus === "REQUESTED"
              ? "bg-red-50 border-red-300 text-[#991B1B]"
              : order.cancelRequestStatus === "APPROVED"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-[#F5F6FA] border-[#D5D5D5] text-[#202224]"
          }`}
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
                  onClick={() => void handleCancelRequestDecision("APPROVE")}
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
                  onClick={() => void handleCancelRequestDecision("REJECT")}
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

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-[14px] border border-[#E0E0E0] p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 font-medium">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 font-semibold">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="order-fullname"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Tên khách hàng <span className="text-red-500">*</span>
            </label>
            <input
              id="order-fullname"
              type="text"
              required
              disabled={!canEdit}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="order-phone"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Số điện thoại <span className="text-red-500">*</span>
            </label>
            <input
              id="order-phone"
              type="text"
              required
              disabled={!canEdit}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="order-email"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Email khách hàng
            </label>
            <input
              id="order-email"
              type="email"
              disabled={!canEdit}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Chưa có email"
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="order-created-at"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Ngày đặt
            </label>
            <input
              id="order-created-at"
              type="text"
              readOnly
              value={formatDateTimeVN(order.createdAt)}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#EAECEE] text-sm text-[#606060] cursor-not-allowed"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="order-note"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Ghi chú
            </label>
            <textarea
              id="order-note"
              rows={3}
              disabled={!canEdit}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú từ khách hàng..."
              className="w-full p-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="order-payment-method"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Phương thức thanh toán
            </label>
            <select
              id="order-payment-method"
              disabled={!canEdit}
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            >
              <option value="CASH">Tiền mặt</option>
              <option value="MOMO">Ví Momo (Lịch sử)</option>
              <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="order-payment-status"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Trạng thái thanh toán
            </label>
            <select
              id="order-payment-status"
              disabled={!canEdit}
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(e.target.value as PaymentStatus)
              }
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            >
              <option value="UNPAID">Chưa thanh toán</option>
              <option value="PAID">Đã thanh toán</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="order-status"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Trạng thái đơn hàng
            </label>
            <select
              id="order-status"
              disabled={!canEdit}
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            >
              <option value="INITIAL">Khởi tạo</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="order-refund-status"
              className="block text-sm font-semibold text-[#606060] mb-2"
            >
              Trạng thái hoàn tiền
            </label>
            <select
              id="order-refund-status"
              disabled={!canEdit}
              value={refundStatus}
              onChange={(e) => setRefundStatus(e.target.value as RefundStatus)}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
            >
              <option value="NONE">Không</option>
              <option value="REFUND_REQUIRED">Cần hoàn tiền</option>
              <option value="REFUNDED">Đã hoàn tiền</option>
            </select>
          </div>
        </div>

        {/* Readonly Tour Items */}
        <div className="space-y-3 pt-2 border-t border-[#E0E0E0]">
          <h2 className="text-sm font-bold text-[#202224]">Danh sách tour</h2>
          <div className="space-y-3">
            {order.items.map((it) => (
              <div
                key={it.id}
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#F5F6FA] border border-[#E0E0E0]"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-white border border-[#E0E0E0] shrink-0">
                  {it.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={it.avatar}
                      alt={it.name}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="flex-1 text-sm space-y-1">
                  <div className="font-bold text-[#202224]">
                    {it.name}
                    {it.departureCode && (
                      <span className="ml-2 text-xs font-semibold text-[#4880FF]">
                        ({it.departureCode})
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#606060] flex flex-wrap gap-x-4 gap-y-1">
                    {it.quantityAdult > 0 && (
                      <span>
                        Người lớn: <b>{it.quantityAdult}</b> x{" "}
                        {formatCurrencyVND(it.priceNewAdult)}
                      </span>
                    )}
                    {it.quantityChild > 0 && (
                      <span>
                        Trẻ em: <b>{it.quantityChild}</b> x{" "}
                        {formatCurrencyVND(it.priceNewChild)}
                      </span>
                    )}
                    {it.quantityBaby > 0 && (
                      <span>
                        Em bé: <b>{it.quantityBaby}</b> x{" "}
                        {formatCurrencyVND(it.priceNewBaby)}
                      </span>
                    )}
                    {(it.singleRoomCount || 0) > 0 && (
                      <span>
                        Phụ thu phòng đơn: <b>{it.singleRoomCount}</b> x{" "}
                        {formatCurrencyVND(it.singleRoomSurcharge || 0)}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#606060]">
                    Ngày khởi hành: <b>{formatDateVN(it.departureDate)}</b> •
                    Khởi hành tại: <b>{it.departureLocation}</b>
                  </div>
                  {(it.airline || it.flightOut) && (
                    <div className="text-xs text-[#4880FF] inline-flex items-center gap-1.5">
                      <Plane className="w-3.5 h-3.5" />
                      <span>
                        {it.airline}
                        {it.flightOut ? ` • Đi: ${it.flightOut}` : ""}
                        {it.flightBack ? ` • Về: ${it.flightBack}` : ""}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Passenger Manifest Table */}
        <div className="space-y-3 pt-2 border-t border-[#E0E0E0]">
          <h2 className="text-sm font-bold text-[#202224] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#4880FF]" />
            <span>Danh sách hành khách ({allPassengers.length})</span>
          </h2>
          {allPassengers.length === 0 ? (
            <p className="text-xs text-[#606060] italic">
              Đơn hàng này không có danh sách hành khách chi tiết.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F5F6FA] border-y border-[#E0E0E0] text-[#606060]">
                    <th className="py-2 px-3 font-semibold">STT</th>
                    <th className="py-2 px-3 font-semibold">Họ và tên</th>
                    <th className="py-2 px-3 font-semibold">Hạng vé</th>
                    <th className="py-2 px-3 font-semibold">Giới tính</th>
                    <th className="py-2 px-3 font-semibold">Ngày sinh</th>
                    <th className="py-2 px-3 font-semibold">CCCD / Hộ chiếu</th>
                    <th className="py-2 px-3 font-semibold">Tour</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E0E0]">
                  {allPassengers.map((p, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 tabular-nums text-[#606060]">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-semibold text-[#202224]">
                        {p.fullName}
                      </td>
                      <td className="py-2 px-3 font-medium text-[#4880FF]">
                        {TIER_LABELS[p.tier] || p.tier}
                      </td>
                      <td className="py-2 px-3">
                        {GENDER_LABELS[p.gender] || p.gender}
                      </td>
                      <td className="py-2 px-3 tabular-nums">
                        {formatDateVN(p.birthDate)}
                      </td>
                      <td className="py-2 px-3 tabular-nums text-[#606060]">
                        {p.documentNumber || "—"}
                      </td>
                      <td className="py-2 px-3 text-[#606060] max-w-[200px] truncate">
                        {p.tourName}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Readonly Payment Breakdown & Reconciliation Audit Metadata */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-3 border-t border-[#E0E0E0] text-sm">
          <div className="space-y-2">
            <h2 className="font-bold text-[#202224] mb-2">
              Thanh toán &amp; Điểm thưởng
            </h2>
            <div className="flex justify-between max-w-sm">
              <span className="text-[#606060]">Tổng tiền:</span>
              <span className="font-semibold tabular-nums">
                {formatCurrencyVND(order.subTotal)}
              </span>
            </div>
            <div className="flex justify-between max-w-sm">
              <span className="text-[#606060]">Giảm giá:</span>
              <span className="font-semibold tabular-nums">
                {formatCurrencyVND(order.discount)}
              </span>
            </div>
            {order.couponCode && (
              <div className="flex justify-between max-w-sm">
                <span className="text-[#606060]">Mã giảm:</span>
                <span className="font-bold text-[#4880FF]">
                  {order.couponCode}
                </span>
              </div>
            )}
            <div className="flex justify-between max-w-sm">
              <span className="text-[#606060]">Điểm đã đổi:</span>
              <span className="font-semibold tabular-nums">
                {(order.pointsRedeemed ?? 0).toLocaleString("vi-VN")} điểm (giảm{" "}
                {formatCurrencyVND(order.pointsDiscount ?? 0)})
              </span>
            </div>
            <div className="flex justify-between max-w-sm">
              <span className="text-[#606060]">Điểm tích lũy:</span>
              <span className="font-semibold text-[#0F766E] tabular-nums">
                +{(order.pointsEarned ?? 0).toLocaleString("vi-VN")} điểm
              </span>
            </div>
            <div className="flex justify-between max-w-sm pt-2 border-t border-[#E0E0E0] text-base">
              <span className="font-bold text-[#202224]">Thanh toán:</span>
              <span className="font-extrabold text-[#B91C1C] tabular-nums">
                {formatCurrencyVND(order.total)}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-4">
            <h2 className="font-bold text-[#202224] mb-2">
              Đối soát &amp; Lịch sử vận hành
            </h2>
            <div className="grid grid-cols-[150px_1fr] gap-y-2 text-xs">
              <span className="text-[#606060]">Mã giao dịch (Ref):</span>
              <span className="font-semibold text-[#202224] break-all">
                {order.paymentRef || "—"}
              </span>

              <span className="text-[#606060]">Thời điểm thanh toán:</span>
              <span className="font-semibold text-[#202224] tabular-nums">
                {order.paidAt ? formatDateTimeVN(order.paidAt) : "Chưa thanh toán"}
              </span>

              <span className="text-[#606060]">Hạn giữ chỗ:</span>
              <span className="font-semibold text-[#202224] tabular-nums">
                {order.expiresAt ? formatDateTimeVN(order.expiresAt) : "Không áp dụng"}
              </span>

              <span className="text-[#606060]">Lý do hủy:</span>
              <span className="font-semibold text-[#B91C1C]">
                {formatCancelReason(order.cancelReason)}
              </span>

              <span className="text-[#606060]">Cập nhật bởi:</span>
              <span className="font-semibold text-[#202224]">
                {order.updatedBy?.fullName || "Hệ thống / Tự động"}
              </span>
            </div>
          </div>
        </div>

        {order.vatInvoice &&
          typeof order.vatInvoice === "object" &&
          Boolean(order.vatInvoice.companyName || order.vatInvoice.taxCode) && (
            <div className="rounded-xl bg-[#EAF2FF]/60 border border-[#BFD6FF] p-4 space-y-2">
              <h2 className="text-sm font-bold text-[#1E3A8A] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#4880FF]" />
                <span>Thông tin xuất hóa đơn GTGT (VAT)</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                <div>
                  <span className="text-[#606060]">Tên công ty: </span>
                  <strong className="text-[#202224]">
                    {order.vatInvoice.companyName || "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-[#606060]">Mã số thuế: </span>
                  <strong className="font-mono text-[#202224]">
                    {order.vatInvoice.taxCode || "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-[#606060]">Địa chỉ: </span>
                  <strong className="text-[#202224]">
                    {order.vatInvoice.companyAddress || "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-[#606060]">Email nhận hóa đơn: </span>
                  <strong className="text-[#202224]">
                    {order.vatInvoice.invoiceEmail || "—"}
                  </strong>
                </div>
              </div>
            </div>
          )}

        <div className="flex flex-wrap items-center gap-4 pt-3">
          <button
            type="submit"
            disabled={!canEdit || submitting}
            title={
              canEdit ? undefined : "Bạn không có quyền chỉnh sửa đơn hàng"
            }
            className="h-12 px-10 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm inline-flex items-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Cập nhật
          </button>

          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#4880FF] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại danh sách
          </Link>
        </div>
      </form>
    </div>
  );
}
