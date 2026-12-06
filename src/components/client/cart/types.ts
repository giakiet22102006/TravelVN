import {
  calculateCouponDiscount,
  findCouponDefinition,
} from "@/lib/knowledge/coupons";
import type { OrderPassengerInput } from "@/types/ota";

export const CART_COUPON_STORAGE_KEY = "travelvn_cart_coupon_v1";

export type PaymentMethodType = "CASH" | "BANK_TRANSFER";
export type OrderPaymentMethodType = PaymentMethodType | "MOMO";
export type CheckoutStep = 1 | 2 | 3;

export interface CreatedOrderItem {
  id: string;
  name: string;
  departureCode?: string | null;
  airline?: string | null;
  flightOut?: string | null;
  flightBack?: string | null;
  departureLocation: string;
  departureDate?: string | null;
  quantityAdult: number;
  quantityChild: number;
  quantityBaby: number;
  singleRoomCount?: number;
  singleRoomSurcharge?: number;
}

export interface CreatedOrderResponse {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  email?: string | null;
  note: string | null;
  subTotal: number;
  discount: number;
  couponCode: string | null;
  pointsRedeemed?: number;
  pointsDiscount?: number;
  pointsEarned?: number;
  total: number;
  paymentMethod: OrderPaymentMethodType;
  paymentStatus: "UNPAID" | "PAID";
  refundStatus: "NONE" | "REFUND_REQUIRED" | "REFUNDED";
  status: "INITIAL" | "APPROVED" | "CANCELLED";
  expiresAt?: string | null;
  paidAt?: string | null;
  items: CreatedOrderItem[];
}

export interface PassengerSlotMeta {
  key: string;
  tourName: string;
  tier: OrderPassengerInput["tier"];
  tierLabel: string;
  slotIndex: number;
}

export interface CouponFeedback {
  type: "success" | "error";
  text: string;
}

export interface CheckoutFieldErrors {
  fullName?: string;
  phone?: string;
  email?: string;
  passengers?: string;
  vatInvoice?: string;
  agreedTerms?: string;
}

export interface ClaimSuccessState {
  totalPointsAdded: number;
  orderPointsAwarded: number;
}

export const PAYMENT_METHOD_LABELS: Record<OrderPaymentMethodType, string> = {
  CASH: "Thanh toán tiền mặt khi đi tour",
  MOMO: "Ví MoMo (Ngừng hỗ trợ mới)",
  BANK_TRANSFER: "Chuyển khoản ngân hàng (VietQR)",
};

export const TIER_LABELS: Record<OrderPassengerInput["tier"], string> = {
  ADULT: "Người lớn",
  CHILD: "Trẻ em",
  BABY: "Em bé",
};

export const CHECKOUT_STEPS: Array<{ step: CheckoutStep; label: string }> = [
  { step: 1, label: "Chuyến đi & Ưu đãi" },
  { step: 2, label: "Hành khách & Liên hệ" },
  { step: 3, label: "Thanh toán & Xác nhận" },
];

export function computePreviewDiscount(code: string, subTotal: number): number {
  const res = calculateCouponDiscount(code, subTotal);
  return res.valid ? res.discount : 0;
}

export function getCouponSuccessText(code: string): string {
  const coupon = findCouponDefinition(code);
  if (!coupon) return `Áp dụng mã ${code} thành công!`;
  if (coupon.discountType === "fixed") {
    return `Áp dụng mã ${coupon.code} thành công: Giảm ${coupon.maxDiscountVND.toLocaleString("vi-VN")}đ!`;
  }
  return `Áp dụng mã ${coupon.code} thành công: Giảm ${coupon.value}% (tối đa ${coupon.maxDiscountVND.toLocaleString("vi-VN")}đ)!`;
}

export function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
