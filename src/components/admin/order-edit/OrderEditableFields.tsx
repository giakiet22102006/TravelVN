"use client";

import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import { formatDateTimeVN } from "@/lib/format";

const FIELD_INPUT_CLS =
  "w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed";

interface OrderEditableFieldsProps {
  canEdit: boolean;
  createdAt: string;
  fullName: string;
  phone: string;
  email: string;
  note: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  refundStatus: RefundStatus;
  onFullNameChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onNoteChange: (val: string) => void;
  onPaymentMethodChange: (val: PaymentMethod) => void;
  onPaymentStatusChange: (val: PaymentStatus) => void;
  onStatusChange: (val: OrderStatus) => void;
  onRefundStatusChange: (val: RefundStatus) => void;
}

export function OrderEditableFields({
  canEdit,
  createdAt,
  fullName,
  phone,
  email,
  note,
  paymentMethod,
  paymentStatus,
  status,
  refundStatus,
  onFullNameChange,
  onPhoneChange,
  onEmailChange,
  onNoteChange,
  onPaymentMethodChange,
  onPaymentStatusChange,
  onStatusChange,
  onRefundStatusChange,
}: OrderEditableFieldsProps) {
  return (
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
          onChange={(e) => onFullNameChange(e.target.value)}
          className={FIELD_INPUT_CLS}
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
          onChange={(e) => onPhoneChange(e.target.value)}
          className={FIELD_INPUT_CLS}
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
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="Chưa có email"
          className={FIELD_INPUT_CLS}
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
          value={formatDateTimeVN(createdAt)}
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
          onChange={(e) => onNoteChange(e.target.value)}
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
            onPaymentMethodChange(e.target.value as PaymentMethod)
          }
          className={FIELD_INPUT_CLS}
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
            onPaymentStatusChange(e.target.value as PaymentStatus)
          }
          className={FIELD_INPUT_CLS}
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
          onChange={(e) => onStatusChange(e.target.value as OrderStatus)}
          className={FIELD_INPUT_CLS}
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
          onChange={(e) => onRefundStatusChange(e.target.value as RefundStatus)}
          className={FIELD_INPUT_CLS}
        >
          <option value="NONE">Không</option>
          <option value="REFUND_REQUIRED">Cần hoàn tiền</option>
          <option value="REFUNDED">Đã hoàn tiền</option>
        </select>
      </div>
    </div>
  );
}
