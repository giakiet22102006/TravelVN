"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, Loader2, Mail } from "lucide-react";
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import type { OrderDetail } from "./order-edit/types";
import { OrderStatusBanners } from "./order-edit/OrderStatusBanners";
import { OrderEditableFields } from "./order-edit/OrderEditableFields";
import { OrderReadonlyDetails } from "./order-edit/OrderReadonlyDetails";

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

      <OrderStatusBanners
        order={order}
        canEdit={canEdit}
        processingCancelAction={processingCancelAction}
        onCancelRequestDecision={(action) =>
          void handleCancelRequestDecision(action)
        }
      />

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

        <OrderEditableFields
          canEdit={canEdit}
          createdAt={order.createdAt}
          fullName={fullName}
          phone={phone}
          email={email}
          note={note}
          paymentMethod={paymentMethod}
          paymentStatus={paymentStatus}
          status={status}
          refundStatus={refundStatus}
          onFullNameChange={setFullName}
          onPhoneChange={setPhone}
          onEmailChange={setEmail}
          onNoteChange={setNote}
          onPaymentMethodChange={setPaymentMethod}
          onPaymentStatusChange={setPaymentStatus}
          onStatusChange={setStatus}
          onRefundStatusChange={setRefundStatus}
        />

        <OrderReadonlyDetails order={order} />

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
