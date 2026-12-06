import { prisma } from "@/lib/prisma";
import { ACTIVE_COUPONS } from "@/lib/knowledge/coupons";
import { listActivePublicCouponsInDb } from "@/lib/coupons-service";
import { SUPPORT_CONTACT, TRAVELVN_POLICIES } from "@/lib/knowledge/policies";
import type { ClientUserPublic } from "@/lib/client-auth";
import { logger } from "@/lib/logger";

async function loadActiveCouponsForAssistant() {
  try {
    const dbCoupons = await listActivePublicCouponsInDb();
    if (dbCoupons.length > 0) {
      return dbCoupons.map((c) => ({
        code: c.code,
        title: c.title,
        discountType: c.discountType,
        value: c.value,
        maxDiscountVND: c.maxDiscountVND,
        description: c.description,
        active: c.active,
        memberOnly: c.memberOnly,
        minOrderVND: c.minOrderVND,
        minTier: c.minTier,
        allowPaidOrderBypass: c.allowPaidOrderBypass,
      }));
    }
  } catch (err) {
    logger.warn("Failed to load DB coupons for AI assistant; using fallback", {}, err);
  }
  return ACTIVE_COUPONS.filter((c) => c.active);
}

export async function executeGetPromotionsAndPolicies(args: {
  topic?: "coupons" | "cancellation" | "payment" | "all";
}) {
  const topic = args.topic || "all";
  const coupons =
    topic === "all" || topic === "coupons"
      ? await loadActiveCouponsForAssistant()
      : undefined;

  return {
    coupons,
    policies:
      topic === "all"
        ? TRAVELVN_POLICIES
        : TRAVELVN_POLICIES.filter((p) => {
            if (topic === "cancellation") return p.id === "cancellation";
            if (topic === "payment") return p.id === "payment" || p.id === "booking";
            return true;
          }),
    supportContact: SUPPORT_CONTACT,
  };
}

export async function executeGetMyOrders(
  args: { orderCode?: string },
  currentUser: ClientUserPublic | null
) {
  if (!currentUser) {
    return {
      authenticated: false,
      message:
        "Bạn chưa đăng nhập. Vui lòng đăng nhập tại /login để xem lịch sử đơn đặt tour cá nhân của bạn.",
    };
  }

  const orderCode = args.orderCode?.trim().toUpperCase();
  const orders = await prisma.order.findMany({
    where: {
      userId: currentUser.id,
      deleted: false,
      ...(orderCode ? { code: orderCode } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      code: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      subTotal: true,
      discount: true,
      couponCode: true,
      total: true,
      createdAt: true,
      items: {
        select: {
          name: true,
          departureDate: true,
          departureLocation: true,
          quantityAdult: true,
          quantityChild: true,
          quantityBaby: true,
        },
      },
    },
  });

  return {
    authenticated: true,
    userName: currentUser.fullName,
    orders: orders.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      items: o.items.map((it) => ({
        ...it,
        departureDate: it.departureDate ? it.departureDate.toISOString() : null,
      })),
    })),
  };
}
