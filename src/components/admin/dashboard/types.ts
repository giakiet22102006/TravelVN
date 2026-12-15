import type { OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";

export interface ChartPoint {
  day: number;
  label: string;
  revenue: number;
  orderCount: number;
}

export interface OrderItemSummary {
  id: string;
  name: string;
  avatar: string | null;
  quantityAdult: number;
  priceNewAdult: number;
  quantityChild: number;
  priceNewChild: number;
  quantityBaby: number;
  priceNewBaby: number;
}

export interface RecentOrder {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  note: string | null;
  subTotal: number;
  discount: number;
  couponCode: string | null;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  createdAt: string;
  items: OrderItemSummary[];
}

export interface DashboardData {
  selectedMonth: string;
  monthOptions: string[];
  kpis: {
    userCount: number;
    orderCount: number;
    totalRevenue: number;
    monthRevenue: number;
    pendingRevenue: number;
    refundRequiredCount: number;
  };
  chartData: ChartPoint[];
  recentOrders: RecentOrder[];
}
