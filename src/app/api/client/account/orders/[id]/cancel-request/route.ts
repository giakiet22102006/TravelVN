import { NextRequest, NextResponse } from "next/server";
import {
  CancelRequestStatus,
  OrderStatus,
  PaymentStatus,
  type Prisma,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import { calculateCancellationPenalty } from "@/lib/cancellation-policy";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

function findEarliestDepartureDate(items: Array<{ departureDate: Date | null }>): Date | null {
  let earliest: Date | null = null;
  for (const item of items) {
    if (!item.departureDate) continue;
    if (!earliest || item.departureDate.getTime() < earliest.getTime()) {
      earliest = item.departureDate;
    }
  }
  return earliest;
}

type CancelRequestTxOutcome =
  | { ok: false; status: number; message: string }
  | {
      ok: true;
      order: {
        id: string;
        code: string;
        cancelRequestStatus: CancelRequestStatus;
        cancelRequestReason: string | null;
        cancelRequestedAt: Date | null;
        estimatedRefundAmount: number | null;
        refundStatus: RefundStatus;
      };
      penalty: ReturnType<typeof calculateCancellationPenalty>;
    };

function validateOrderForCancelRequest(
  order: {
    userId: string | null;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    cancelRequestStatus: CancelRequestStatus;
  },
  userId: string
): { status: number; message: string } | null {
  if (order.userId !== userId) {
    return { status: 403, message: "Bạn không có quyền thao tác đơn hàng này" };
  }
  if (order.status === OrderStatus.CANCELLED) {
    return { status: 400, message: "Đơn hàng đã ở trạng thái hủy." };
  }
  if (order.paymentStatus !== PaymentStatus.PAID && order.status !== OrderStatus.APPROVED) {
    return {
      status: 400,
      message: "Đơn chưa thanh toán có thể hủy trực tiếp không cần gửi yêu cầu hoàn tiền.",
    };
  }
  if (order.cancelRequestStatus === CancelRequestStatus.REQUESTED) {
    return {
      status: 409,
      message: "Yêu cầu hủy / hoàn tiền của đơn này đang chờ xử lý.",
    };
  }
  return null;
}

async function submitCancelRequestTx(
  tx: Prisma.TransactionClient,
  id: string,
  userId: string,
  reason: string
): Promise<CancelRequestTxOutcome> {
  await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "id" = ${id} AND "deleted" = false FOR UPDATE`;

  const order = await tx.order.findFirst({
    where: { id, deleted: false },
    include: {
      items: { select: { departureDate: true } },
    },
  });

  if (!order) {
    return { ok: false, status: 404, message: "Không tìm thấy đơn hàng" };
  }

  const invalid = validateOrderForCancelRequest(order, userId);
  if (invalid) {
    return { ok: false, ...invalid };
  }

  const earliestDate = findEarliestDepartureDate(order.items);
  if (!earliestDate) {
    return {
      ok: false,
      status: 400,
      message:
        "Đơn hàng chưa có ngày khởi hành xác định. Vui lòng liên hệ CSKH để được hỗ trợ hủy.",
    };
  }

  const penalty = calculateCancellationPenalty({
    departureDate: earliestDate,
    total: order.total,
  });

  if (!penalty.allowed) {
    return {
      ok: false,
      status: 400,
      message: penalty.warningMessage || "Tour đã khởi hành, không thể gửi yêu cầu hủy trực tuyến.",
    };
  }

  const updated = await tx.order.update({
    where: { id: order.id },
    data: {
      cancelRequestStatus: CancelRequestStatus.REQUESTED,
      cancelRequestReason: reason,
      cancelRequestedAt: new Date(),
      estimatedRefundAmount: penalty.estimatedRefundAmount,
      ...(order.paymentStatus === PaymentStatus.PAID
        ? { refundStatus: RefundStatus.REFUND_REQUIRED }
        : {}),
    },
    select: {
      id: true,
      code: true,
      cancelRequestStatus: true,
      cancelRequestReason: true,
      cancelRequestedAt: true,
      estimatedRefundAmount: true,
      refundStatus: true,
    },
  });

  return { ok: true, order: updated, penalty };
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await params;
    const rawBody: unknown = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
      return NextResponse.json({ message: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
    }

    const body = rawBody as Record<string, unknown>;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (reason.length < 5 || reason.length > 500) {
      return NextResponse.json(
        { message: "Vui lòng nhập lý do hủy từ 5 đến 500 ký tự." },
        { status: 400 }
      );
    }

    const outcome = await prisma.$transaction((tx) =>
      submitCancelRequestTx(tx, id, currentUser.id, reason)
    );

    if (!outcome.ok) {
      return NextResponse.json({ message: outcome.message }, { status: outcome.status });
    }

    return NextResponse.json({
      message:
        "Đã gửi yêu cầu hủy / hoàn tiền! Bộ phận CSKH VN.TRAVEL sẽ xử lý và liên hệ xác nhận sớm nhất.",
      order: outcome.order,
      penalty: outcome.penalty,
    });
  } catch (error) {
    logger.error("POST /api/client/account/orders/[id]/cancel-request error:", error);
    return NextResponse.json({ message: "Lỗi hệ thống khi gửi yêu cầu hủy đơn" }, { status: 500 });
  }
}
