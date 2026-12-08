import {
  CancelRequestStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import type { OrderPassengerInput } from "@/types/ota";

export interface OrderDetailItem {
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

export interface VatInvoiceInfo {
  companyName?: string;
  taxCode?: string;
  companyAddress?: string;
  invoiceEmail?: string;
}

export interface OrderDetail {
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

export const CANCEL_REASON_LABELS: Record<string, string> = {
  HOLD_EXPIRED: "Hết hạn giữ chỗ thanh toán (HOLD_EXPIRED)",
  ADMIN_CANCELLED: "Quản trị viên hủy đơn (ADMIN_CANCELLED)",
  USER_CANCELLED: "Khách hàng hủy đơn (USER_CANCELLED)",
  CUSTOMER_CANCEL_APPROVED:
    "Đã duyệt yêu cầu hủy của khách (CUSTOMER_CANCEL_APPROVED)",
};

export const CANCEL_REQUEST_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "Đang chờ duyệt hủy",
  APPROVED: "Đã chấp nhận hủy & hoàn tiền",
  REJECTED: "Đã từ chối yêu cầu hủy",
};

export const GENDER_LABELS: Record<string, string> = {
  MALE: "Nam",
  FEMALE: "Nữ",
  OTHER: "Khác",
};

export const TIER_LABELS: Record<string, string> = {
  ADULT: "Người lớn",
  CHILD: "Trẻ em",
  BABY: "Em bé",
};

export function formatCancelReason(reason?: string | null): string {
  if (!reason) return "—";
  return CANCEL_REASON_LABELS[reason] || reason;
}
