import { OrderStatus, PaymentStatus, RefundStatus } from "@prisma/client";

export type UserStatus = "INITIAL" | "ACTIVE" | "INACTIVE";

export interface UserRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  avatar: string | null;
  status: UserStatus;
  loyaltyPoints?: number;
  lifetimePoints?: number;
  createdAt: string;
}

export interface Customer360Detail extends UserRow {
  provider?: string;
  loyaltyPoints: number;
  lifetimePoints: number;
  memberTier: {
    tier: "BRONZE" | "SILVER" | "GOLD";
    label: string;
    progressPercent: number;
    pointsToNext: number;
  };
  paidOrderCount: number;
  totalSpent: number;
  orders: Array<{
    id: string;
    code: string;
    total: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
    createdAt: string;
    items: Array<{ id: string; name: string; departureDate: string | null }>;
  }>;
  loyaltyTransactions: Array<{
    id: string;
    type: string;
    points: number;
    description: string;
    createdAt: string;
  }>;
}

export interface UserEditFormValues {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  avatar: string;
  status: UserStatus;
}

export const TIER_BADGE_CLASSES: Record<string, string> = {
  GOLD: "bg-amber-100 text-[#B45309] border border-amber-300",
  SILVER: "bg-slate-100 text-slate-700 border border-slate-300",
  BRONZE: "bg-orange-50 text-orange-800 border border-orange-200",
};
