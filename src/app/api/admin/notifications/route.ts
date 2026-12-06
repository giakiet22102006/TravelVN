import { NextResponse } from "next/server";
import {
  ContactStatus,
  ContactType,
  OrderStatus,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hasAdminPermission, requireAdmin } from "@/lib/auth";
import { formatCurrencyVND } from "@/lib/format";
import { logger } from "@/lib/logger";

export interface AdminNotificationItem {
  id: string;
  type: "refund" | "order" | "contact";
  title: string;
  description: string;
  href: string;
  createdAt: string;
}

function formatContactNotification(contact: {
  id: string;
  type: ContactType;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  tourName: string | null;
  createdAt: Date;
}): AdminNotificationItem {
  const identity =
    contact.fullName?.trim() ||
    contact.phone?.trim() ||
    contact.email?.trim() ||
    "Khách hàng";

  if (contact.type === ContactType.TOUR_INQUIRY) {
    return {
      id: `contact-${contact.id}`,
      type: "contact",
      title: "Yêu cầu tư vấn tour",
      description: contact.tourName
        ? `${identity} • ${contact.tourName}`
        : `${identity}${contact.phone ? ` • ${contact.phone}` : ""}`,
      href: "/admin/contacts",
      createdAt: contact.createdAt.toISOString(),
    };
  }

  if (contact.type === ContactType.CALLBACK) {
    return {
      id: `contact-${contact.id}`,
      type: "contact",
      title: "Yêu cầu gọi lại tư vấn",
      description: `${identity}${contact.phone ? ` • ${contact.phone}` : ""}`,
      href: "/admin/contacts",
      createdAt: contact.createdAt.toISOString(),
    };
  }

  return {
    id: `contact-${contact.id}`,
    type: "contact",
    title: "Đăng ký nhận bản tin",
    description: contact.email?.trim() || identity,
    href: "/admin/contacts",
    createdAt: contact.createdAt.toISOString(),
  };
}

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { admin } = auth;

    const canViewOrders = hasAdminPermission(admin, "order_view");
    const canViewContacts = hasAdminPermission(admin, "contact_view");

    const [
      refundRequiredCount,
      pendingOrdersCount,
      newContactsCount,
      refundOrders,
      recentOrders,
      recentContacts,
    ] = await Promise.all([
      canViewOrders
        ? prisma.order.count({
            where: { deleted: false, refundStatus: RefundStatus.REFUND_REQUIRED },
          })
        : Promise.resolve(0),
      canViewOrders
        ? prisma.order.count({
            where: { deleted: false, status: OrderStatus.INITIAL },
          })
        : Promise.resolve(0),
      canViewContacts
        ? prisma.contact.count({
            where: { deleted: false, status: ContactStatus.NEW },
          })
        : Promise.resolve(0),
      canViewOrders
        ? prisma.order.findMany({
            where: { deleted: false, refundStatus: RefundStatus.REFUND_REQUIRED },
            orderBy: { updatedAt: "desc" },
            take: 4,
            select: {
              id: true,
              code: true,
              fullName: true,
              total: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      canViewOrders
        ? prisma.order.findMany({
            where: { deleted: false, status: OrderStatus.INITIAL },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true,
              code: true,
              fullName: true,
              total: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
      canViewContacts
        ? prisma.contact.findMany({
            where: { deleted: false, status: ContactStatus.NEW },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true,
              type: true,
              email: true,
              fullName: true,
              phone: true,
              tourName: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const refundItems: AdminNotificationItem[] = refundOrders.map((ord) => ({
      id: `refund-${ord.id}`,
      type: "refund",
      title: `CẦN HOÀN TIỀN ${ord.code}`,
      description: `${ord.fullName} • ${formatCurrencyVND(ord.total)}`,
      href: `/admin/orders/edit/${ord.id}`,
      createdAt: ord.updatedAt.toISOString(),
    }));

    const standardItems: AdminNotificationItem[] = [
      ...recentOrders.map((ord) => ({
        id: `order-${ord.id}`,
        type: "order" as const,
        title: `Đơn mới ${ord.code}`,
        description: `${ord.fullName} • ${formatCurrencyVND(ord.total)}`,
        href: `/admin/orders/edit/${ord.id}`,
        createdAt: ord.createdAt.toISOString(),
      })),
      ...recentContacts.map(formatContactNotification),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const items = [...refundItems, ...standardItems].slice(0, 10);

    return NextResponse.json({
      totalCount: refundRequiredCount + pendingOrdersCount + newContactsCount,
      refundRequiredCount,
      pendingOrdersCount,
      newContactsCount,
      items,
    });
  } catch (error) {
    logger.error("GET /api/admin/notifications error:", error);
    return NextResponse.json(
      { message: "Lỗi tải thông báo" },
      { status: 500 }
    );
  }
}
