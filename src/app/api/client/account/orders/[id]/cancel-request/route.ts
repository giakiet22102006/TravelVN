import { NextRequest, NextResponse } from "next/server";
import {
  CancelRequestStatus,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import { calculateCancellationPenalty } from "@/lib/cancellation-policy";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

function findEarliestDepartureDate(
  items: Array<{ departureDate: Date | null }>
): Date | null {
  let earliest: Date | null = null;
  for (const item of items) {
    if (!item.departureDate) continue;
    if (!earliest || item.departureDate.getTime() < earliest.getTime()) {
      earliest = item.departureDate;
    }
  }
  return earliest;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    const { id } = await params;
    const body = (await req.json()) as Record<string, unknown>;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (reason.length < 5 || reason.length > 500) {
      return NextResponse.json(
        { message: "Vui lòng nhập lý do hủy từ 5 đến 500 ký tự." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findFirst({
      where: { id, deleted: false },
      include: {
        items: { select: { departureDate: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { message: "Không tìm thấy đơn hàng" },
        { status: 404 }
      );
    }

    if (order.userId !== currentUser.id) {
      return NextResponse.json(
        { message: "Bạn không có quyền thao tác đơn hàng này" },
        { status: 403 }
      );
    }

    if (order.status === OrderStatus.CANCELLED) {
      return NextResponse.json(
        { message: "Đơn hàng đã ở trạng thái hủy." },
        { status: 400 }
      );
    }

    if (
      order.paymentStatus !== PaymentStatus.PAID &&
      order.status !== OrderStatus.APPROVED
    ) {
      return NextResponse.json(
        {
          message:
            "Đơn chưa thanh toán có thể hủy trực tiếp không cần gửi yêu cầu hoàn tiền.",
        },
        { status: 400 }
      );
    }

    if (order.cancelRequestStatus === CancelRequestStatus.REQUESTED) {
      return NextResponse.json(
        { message: "Yêu cầu hủy / hoàn tiền của đơn này đang chờ xử lý." },
        { status: 409 }
      );
    }

    const earliestDate = findEarliestDepartureDate(order.items);
    if (!earliestDate) {
      return NextResponse.json(
        {
          message:
            "Đơn hàng chưa có ngày khởi hành xác định. Vui lòng liên hệ CSKH để được hỗ trợ hủy.",
        },
        { status: 400 }
      );
    }

    const penalty = calculateCancellationPenalty({
      departureDate: earliestDate,
      total: order.total,
    });

    if (!penalty.allowed) {
      return NextResponse.json(
        {
          message:
            penalty.warningMessage ||
            "Tour đã khởi hành, không thể gửi yêu cầu hủy trực tuyến.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.order.update({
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

    return NextResponse.json({
      message:
        "Đã gửi yêu cầu hủy / hoàn tiền! Bộ phận CSKH VN.TRAVEL sẽ xử lý và liên hệ xác nhận sớm nhất.",
      order: updated,
      penalty,
    });
  } catch (error) {
    logger.error(
      "POST /api/client/account/orders/[id]/cancel-request error:",
      error
    );
    return NextResponse.json(
      { message: "Lỗi hệ thống khi gửi yêu cầu hủy đơn" },
      { status: 500 }
    );
  }
}
