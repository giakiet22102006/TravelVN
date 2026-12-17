import {
  CancelRequestStatus,
  OrderStatus,
  PaymentStatus,
  type Prisma,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { restoreOrderInventory } from "@/lib/admin-api";
import { reserveOrderItemStock } from "@/lib/order-holds";
import { reclaimCouponUsageOnReopenTx, releaseCouponUsageTx } from "@/lib/coupons-service";
import {
  awardOrderPointsIfEligibleTx,
  refundRedeemedPointsIfAnyTx,
  revokeEarnedPointsOnRefundTx,
} from "@/lib/loyalty";
import { reconcileRedeemedPointsOnReopenTx } from "@/lib/payment-webhook";
import type { OrderStatusEmailKind } from "@/lib/email";
import {
  detectStatusEmailKind,
  OrderUpdateError,
  type ParsedOrderUpdateInput,
} from "./admin-order-parsing";

export { OrderUpdateError, parseOrderUpdateInput } from "./admin-order-parsing";

type OrderWithItems = NonNullable<
  Awaited<ReturnType<typeof prisma.order.findFirst<{ include: { items: true } }>>>
>;

export async function approveCancelRequestTx(
  tx: Prisma.TransactionClient,
  existing: OrderWithItems,
  adminId: string
) {
  if (existing.cancelRequestStatus !== CancelRequestStatus.REQUESTED) {
    throw new OrderUpdateError("Đơn hàng không có yêu cầu hủy đang chờ duyệt.", 409);
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const restorableItems = existing.items.filter(
    (it) => !it.departureDate || it.departureDate >= startOfToday
  );

  if (existing.status !== OrderStatus.CANCELLED && restorableItems.length > 0) {
    await restoreOrderInventory(tx, restorableItems);
  }
  await revokeEarnedPointsOnRefundTx(tx, existing.id);
  await refundRedeemedPointsIfAnyTx(tx, existing.id, "Hoàn điểm do duyệt yêu cầu hủy tour");
  if (
    existing.status !== OrderStatus.CANCELLED &&
    existing.paymentStatus === PaymentStatus.UNPAID
  ) {
    await releaseCouponUsageTx(tx, existing.couponCode);
  }

  const isPaid = existing.paymentStatus === PaymentStatus.PAID;
  const savedOrder = await tx.order.update({
    where: { id: existing.id },
    data: {
      status: OrderStatus.CANCELLED,
      cancelReason: "CUSTOMER_CANCEL_APPROVED",
      cancelRequestStatus: CancelRequestStatus.APPROVED,
      refundStatus: isPaid ? RefundStatus.REFUNDED : existing.refundStatus,
      updatedById: adminId,
    },
    include: {
      items: true,
      updatedBy: { select: { id: true, fullName: true } },
    },
  });

  const emailKind: OrderStatusEmailKind = isPaid ? "REFUNDED" : "CANCELLED";
  return {
    item: savedOrder,
    emailKind,
    message: isPaid
      ? "Đã chấp nhận yêu cầu hủy và đánh dấu đã hoàn tiền!"
      : "Đã chấp nhận yêu cầu hủy đơn hàng!",
  };
}

export async function rejectCancelRequestTx(
  tx: Prisma.TransactionClient,
  existing: OrderWithItems,
  adminId: string
) {
  if (existing.cancelRequestStatus !== CancelRequestStatus.REQUESTED) {
    throw new OrderUpdateError("Đơn hàng không có yêu cầu hủy đang chờ duyệt.", 409);
  }

  const resetRefund =
    existing.refundStatus === RefundStatus.REFUND_REQUIRED &&
    existing.status !== OrderStatus.CANCELLED
      ? RefundStatus.NONE
      : existing.refundStatus;

  const savedOrder = await tx.order.update({
    where: { id: existing.id },
    data: {
      cancelRequestStatus: CancelRequestStatus.REJECTED,
      refundStatus: resetRefund,
      updatedById: adminId,
    },
    include: {
      items: true,
      updatedBy: { select: { id: true, fullName: true } },
    },
  });

  return {
    item: savedOrder,
    emailKind: null as OrderStatusEmailKind | null,
    message: "Đã từ chối yêu cầu hủy đơn hàng.",
  };
}

async function syncInventoryOnOrderTransitionTx(
  tx: Prisma.TransactionClient,
  existing: OrderWithItems,
  nextStatus: OrderStatus
) {
  if (existing.status !== "CANCELLED" && nextStatus === "CANCELLED") {
    await restoreOrderInventory(tx, existing.items);
    await refundRedeemedPointsIfAnyTx(tx, existing.id, "Hoàn điểm do Admin hủy đơn");
    if (existing.paymentStatus === PaymentStatus.UNPAID) {
      await releaseCouponUsageTx(tx, existing.couponCode);
    }
    return;
  }

  if (existing.status !== "CANCELLED" || nextStatus === "CANCELLED") {
    return;
  }

  for (const item of existing.items) {
    if (!item.tourId) continue;
    const ok = await reserveOrderItemStock(tx, {
      tourId: item.tourId,
      departureId: item.departureId,
      quantityAdult: item.quantityAdult,
      quantityChild: item.quantityChild,
      quantityBaby: item.quantityBaby,
    });
    if (!ok) {
      throw new OrderUpdateError(
        `Tour "${item.name}" không còn đủ chỗ trống để kích hoạt lại đơn hàng`,
        409
      );
    }
  }

  if (existing.couponCode && existing.paymentStatus === PaymentStatus.UNPAID) {
    const couponReclaimed = await reclaimCouponUsageOnReopenTx(tx, existing.couponCode, {
      enforceLimit: true,
    });
    if (!couponReclaimed) {
      throw new OrderUpdateError(
        `Mã giảm giá "${existing.couponCode}" đã hết lượt sử dụng, không thể kích hoạt lại đơn hàng.`,
        409
      );
    }
  }

  const reconcile = await reconcileRedeemedPointsOnReopenTx(tx, {
    id: existing.id,
    userId: existing.userId,
    pointsRedeemed: existing.pointsRedeemed,
  });
  if (reconcile.insufficient) {
    throw new OrderUpdateError(
      "Khách hàng không còn đủ điểm thưởng để kích hoạt lại đơn hàng đã hoàn điểm.",
      409
    );
  }
}

function buildOrderTransitionPatches(
  existing: OrderWithItems,
  nextStatus: OrderStatus,
  paymentStatus: PaymentStatus
) {
  const cancelReasonUpdate =
    existing.status !== "CANCELLED" && nextStatus === "CANCELLED"
      ? { cancelReason: "ADMIN_CANCELLED" }
      : existing.status === "CANCELLED" && nextStatus !== "CANCELLED"
        ? { cancelReason: null }
        : {};

  const paidAtUpdate =
    existing.paymentStatus !== PaymentStatus.PAID && paymentStatus === PaymentStatus.PAID
      ? { paidAt: existing.paidAt ?? new Date() }
      : {};

  return { ...cancelReasonUpdate, ...paidAtUpdate };
}

export async function applyStandardOrderUpdateTx(
  tx: Prisma.TransactionClient,
  existing: OrderWithItems,
  input: ParsedOrderUpdateInput,
  adminId: string
) {
  const {
    fullName,
    phone,
    email,
    note,
    paymentMethod,
    paymentStatus,
    nextStatus,
    nextRefundStatus,
  } = input;

  if (
    existing.paymentStatus === PaymentStatus.PAID &&
    paymentStatus === PaymentStatus.UNPAID &&
    (nextStatus === OrderStatus.CANCELLED || Boolean(existing.paymentRef))
  ) {
    throw new OrderUpdateError(
      "Đơn hàng đã được thanh toán trước đó. Vui lòng tải lại trang trước khi cập nhật hoặc hoàn tiền.",
      409
    );
  }

  await syncInventoryOnOrderTransitionTx(tx, existing, nextStatus);

  const transitionPatches = buildOrderTransitionPatches(existing, nextStatus, paymentStatus);

  const savedOrder = await tx.order.update({
    where: { id: existing.id },
    data: {
      fullName,
      phone,
      ...(email !== undefined ? { email } : {}),
      note,
      paymentMethod,
      paymentStatus,
      ...(nextRefundStatus !== undefined ? { refundStatus: nextRefundStatus } : {}),
      status: nextStatus,
      ...transitionPatches,
      updatedById: adminId,
    },
    include: {
      items: true,
      updatedBy: { select: { id: true, fullName: true } },
    },
  });

  const effectiveRefundStatus = nextRefundStatus ?? existing.refundStatus;
  const emailKind = detectStatusEmailKind(
    {
      status: existing.status,
      paymentStatus: existing.paymentStatus,
      refundStatus: existing.refundStatus,
    },
    {
      status: nextStatus,
      paymentStatus,
      refundStatus: effectiveRefundStatus,
    }
  );

  if (
    effectiveRefundStatus === RefundStatus.REFUNDED ||
    nextStatus === OrderStatus.CANCELLED ||
    paymentStatus === PaymentStatus.UNPAID
  ) {
    await revokeEarnedPointsOnRefundTx(tx, existing.id);
    return { item: savedOrder, emailKind };
  }

  if (nextStatus === OrderStatus.APPROVED && paymentStatus === PaymentStatus.PAID) {
    const award = await awardOrderPointsIfEligibleTx(tx, existing.id);
    if (award.awarded) {
      return {
        item: { ...savedOrder, pointsEarned: award.points },
        emailKind,
      };
    }
  }

  return { item: savedOrder, emailKind };
}
