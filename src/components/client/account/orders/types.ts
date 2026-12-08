export interface CustomerOrderItem {
  id: string;
  tourId: string | null;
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
  tour?: { slug: string } | null;
}

export interface CustomerOrder {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  note: string | null;
  subTotal: number;
  discount: number;
  couponCode: string | null;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  total: number;
  paymentMethod: "CASH" | "MOMO" | "BANK_TRANSFER";
  paymentStatus: "UNPAID" | "PAID";
  refundStatus?: "NONE" | "REFUND_REQUIRED" | "REFUNDED";
  cancelRequestStatus?: "NONE" | "REQUESTED" | "APPROVED" | "REJECTED";
  cancelRequestReason?: string | null;
  cancelRequestedAt?: string | null;
  estimatedRefundAmount?: number | null;
  status: "INITIAL" | "APPROVED" | "CANCELLED";
  createdAt: string;
  items: CustomerOrderItem[];
}

export const STATUS_TABS = [
  { key: "", label: "Tất cả" },
  { key: "INITIAL", label: "Chờ duyệt" },
  { key: "APPROVED", label: "Đã duyệt" },
  { key: "CANCELLED", label: "Đã hủy" },
];

export const STATUS_BADGES: Record<
  CustomerOrder["status"],
  { label: string; cls: string }
> = {
  INITIAL: {
    label: "Chờ duyệt",
    cls: "bg-status-warn-bg text-status-warn border-status-warn-border",
  },
  APPROVED: {
    label: "Đã duyệt",
    cls: "bg-status-success-bg text-status-success border-status-success-border",
  },
  CANCELLED: {
    label: "Đã hủy",
    cls: "bg-status-danger-bg text-status-danger border-status-danger-border",
  },
};

export const PAYMENT_LABELS: Record<CustomerOrder["paymentMethod"], string> = {
  CASH: "Tiền mặt khi đi tour",
  MOMO: "Ví MoMo (Ngừng hỗ trợ mới)",
  BANK_TRANSFER: "Chuyển khoản ngân hàng",
};

export const CANCEL_REQUEST_BADGES: Record<
  "REQUESTED" | "APPROVED" | "REJECTED",
  { label: string; cls: string }
> = {
  REQUESTED: {
    label: "Đang chờ duyệt hủy",
    cls: "bg-status-warn-bg text-status-warn border-status-warn-border",
  },
  APPROVED: {
    label: "Đã chấp nhận hủy",
    cls: "bg-status-success-bg text-status-success border-status-success-border",
  },
  REJECTED: {
    label: "Đã từ chối hủy",
    cls: "bg-status-danger-bg text-status-danger border-status-danger-border",
  },
};

export function getEarliestItemDeparture(
  items: CustomerOrderItem[]
): string | null {
  let earliestTs = Number.POSITIVE_INFINITY;
  let earliestVal: string | null = null;
  for (const item of items) {
    if (!item.departureDate) continue;
    const ts = new Date(item.departureDate).getTime();
    if (!Number.isNaN(ts) && ts < earliestTs) {
      earliestTs = ts;
      earliestVal = item.departureDate;
    }
  }
  return earliestVal;
}
