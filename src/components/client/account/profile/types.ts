import type {
  LoyaltyTransactionItem,
  LoyaltyTransactionType,
  MemberTier,
  MemberTierInfo,
} from "@/types/ota";

export interface MemberCouponItem {
  code: string;
  title: string;
  discountType: "fixed" | "percent";
  value: number;
  maxDiscountVND: number;
  description: string;
  memberOnly: boolean;
  minOrderVND: number | null;
  minTier: MemberTier | null;
  allowPaidOrderBypass: boolean;
  eligibility: {
    eligible: boolean;
    requiresAuth?: boolean;
    reason?: string;
  };
}

export interface LoyaltySummaryResponse {
  loyaltyPoints: number;
  lifetimePoints: number;
  tierInfo: MemberTierInfo;
  paidOrderCount: number;
  coupons: MemberCouponItem[];
  transactions: LoyaltyTransactionItem[];
}

export const TIER_STYLES: Record<MemberTier, { badgeCls: string; nextLabel: string }> = {
  BRONZE: {
    badgeCls: "bg-surface-muted border-strong text-ink-muted",
    nextLabel: "Thành viên Bạc",
  },
  SILVER: {
    badgeCls: "bg-client-soft border-client-border text-client-primary",
    nextLabel: "Thành viên Vàng",
  },
  GOLD: {
    badgeCls: "bg-client-sun/25 border-client-sun text-ink",
    nextLabel: "",
  },
};

export const TX_TYPE_META: Record<LoyaltyTransactionType, { label: string; badgeCls: string }> = {
  WELCOME_BONUS: {
    label: "Quà chào mừng",
    badgeCls: "bg-status-success-bg text-status-success border-status-success-border",
  },
  ORDER_EARN: {
    label: "Tích điểm",
    badgeCls: "bg-status-success-bg text-status-success border-status-success-border",
  },
  ORDER_REDEEM: {
    label: "Đổi điểm",
    badgeCls: "bg-client-soft text-client-primary border-client-border",
  },
  ORDER_REDEEM_REFUND: {
    label: "Hoàn điểm",
    badgeCls: "bg-status-warn-bg text-status-warn border-status-warn-border",
  },
  ORDER_REDEEM_RECLAIM: {
    label: "Thu lại điểm đổi",
    badgeCls: "bg-client-soft text-client-primary border-client-border",
  },
  ORDER_REFUND_REVOKE: {
    label: "Thu hồi điểm",
    badgeCls: "bg-status-danger-bg text-status-danger border-status-danger-border",
  },
};
