import type { ComponentType } from "react";
import {
  Activity,
  CalendarClock,
  Compass,
  FolderTree,
  LayoutDashboard,
  Mail,
  Newspaper,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  TicketPercent,
  UserCircle,
  Users,
} from "lucide-react";

export interface AdminNotificationItem {
  id: string;
  type: "refund" | "order" | "contact";
  title: string;
  description: string;
  href: string;
  createdAt: string;
}

export interface AdminNotificationsResponse {
  totalCount: number;
  refundRequiredCount?: number;
  pendingOrdersCount: number;
  newContactsCount: number;
  items: AdminNotificationItem[];
}

export interface AdminNavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  requiredPermissions: string[];
}

export const PRIMARY_NAV: AdminNavItem[] = [
  {
    href: "/admin/dashboard",
    label: "Tổng quan",
    icon: LayoutDashboard,
    requiredPermissions: ["dashboard_view"],
  },
  {
    href: "/admin/categories",
    label: "Quản lý danh mục",
    icon: FolderTree,
    requiredPermissions: ["category_view"],
  },
  {
    href: "/admin/tours",
    label: "Quản lý tour",
    icon: Compass,
    requiredPermissions: ["tour_view"],
  },
  {
    href: "/admin/departures",
    label: "Điều hành khởi hành",
    icon: CalendarClock,
    requiredPermissions: ["tour_view", "order_view"],
  },
  {
    href: "/admin/orders",
    label: "Quản lý đơn hàng",
    icon: ShoppingBag,
    requiredPermissions: ["order_view"],
  },
  {
    href: "/admin/coupons",
    label: "Mã giảm giá",
    icon: TicketPercent,
    requiredPermissions: ["coupon_view"],
  },
  {
    href: "/admin/reviews",
    label: "Quản lý đánh giá",
    icon: Star,
    requiredPermissions: ["review_view"],
  },
  {
    href: "/admin/news",
    label: "Quản lý tin tức",
    icon: Newspaper,
    requiredPermissions: ["news_view"],
  },
  {
    href: "/admin/users",
    label: "Quản lý người dùng",
    icon: Users,
    requiredPermissions: ["user_view"],
  },
  {
    href: "/admin/contacts",
    label: "Thông tin liên hệ",
    icon: Mail,
    requiredPermissions: ["contact_view"],
  },
];

export const SECONDARY_NAV: AdminNavItem[] = [
  {
    href: "/admin/settings",
    label: "Cài đặt chung",
    icon: Settings,
    requiredPermissions: ["setting_view", "role_view", "admin_view"],
  },
  {
    href: "/admin/settings/webhooks",
    label: "Nhật ký Webhook",
    icon: Activity,
    requiredPermissions: ["order_view", "setting_view"],
  },
  {
    href: "/admin/settings/audit-logs",
    label: "Nhật ký kiểm toán",
    icon: ShieldCheck,
    requiredPermissions: [
      "role_view",
      "admin_view",
      "role-view",
      "account-admin-view",
    ],
  },
  {
    href: "/admin/profile",
    label: "Thông tin cá nhân",
    icon: UserCircle,
    requiredPermissions: [],
  },
];
