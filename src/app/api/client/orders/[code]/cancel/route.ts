import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import {
  releaseExpiredOrderHolds,
  restoreOrderInventoryShared,
} from "@/lib/order-holds";
import { refundRedeemedPointsIfAnyTx } from "@/lib/loyalty";
import { releaseCouponUsageTx } from "@/lib/coupons-service";
import { sendOrderStatusUpdateEmail } from "@/lib/email";
import {
  checkRateLimitAsync,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const GENERIC_NOT_FOUND_MESSAGE =
  "Không tìm thấy đơn hàng khớp với mã và số điện thoại đã nhập";

function normalizePhone(input: string): string {
  return input.trim().replace(/[\s.-]/g, "");
}

async function parseCancelPhone(req: NextRequest): Promise<string | null> {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    return phone || null;
  } catch {
    return null;
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const ip = getClientIp(req);
    const limit = await checkRateLimitAsync(
      `client:order-cancel:${ip}`,
      6,
      5 * 60 * 1000
    );
    if (!limit.allowed) {
      return rateLimitExceededResponse(
        limit.retryAfterSec,
        "Bạn thao tác quá nhanh, vui lòng thử lại sau."
      );
    }

    const { code } = await params;
    const orderCode = decodeURIComponent(code || "").trim().toUpperCase();
    const phone = await parseCancelPhone(req);
    if (!orderCode || !phone) {
      return NextResponse.json(
        { message: "Thiếu mã đơn hàng hoặc số điện thoại xác thực" },
        { status: 400 }
      );
    }

    await releaseExpiredOrderHolds({ orderCode });

    const order = await prisma.order.findFirst({
      where: {
        code: { equals: orderCode, mode: "insensitive" },
        deleted: false,
      },
      include: { items: true },
    });

    if (!order || normalizePhone(phone) !== normalizePhone(order.phone)) {
      return NextResponse.json(
        { message: GENERIC_NOT_FOUND_MESSAGE },
        { status: 404 }
      );
    }

    if (
      order.status !== OrderStatus.INITIAL ||
      order.paymentStatus !== PaymentStatus.UNPAID
    ) {
      return NextResponse.json(
        {
          message:
            "Chỉ có thể hủy trực tuyến đơn hàng đang ở trạng thái chờ thanh toán (Khởi tạo)",
        },
        { status: 400 }
      );
    }

    const cancelled = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "Order" WHERE "id" = ${order.id} AND "deleted" = false FOR UPDATE`;

      const updated = await tx.order.updateMany({
        where: {
          id: order.id,
          deleted: false,
          status: OrderStatus.INITIAL,
          paymentStatus: PaymentStatus.UNPAID,
        },
        data: {
          status: OrderStatus.CANCELLED,
          cancelReason: "GUEST_CANCELLED",
        },
      });

      if (updated.count === 0) return false;

      await restoreOrderInventoryShared(tx, order.items);
      await refundRedeemedPointsIfAnyTx(
        tx,
        order.id,
        "Hoàn điểm do khách hủy đơn"
      );
      await releaseCouponUsageTx(tx, order.couponCode);

      return true;
    });

    if (!cancelled) {
      return NextResponse.json(
        { message: "Đơn hàng đã thay đổi trạng thái trước đó" },
        { status: 409 }
      );
    }

    revalidateClientToursCache();

    if (order.email) {
      try {
        await sendOrderStatusUpdateEmail({
          to: order.email,
          orderCode: order.code,
          fullName: order.fullName,
          statusKind: "CANCELLED",
          total: order.total,
          cancelReason: "Khách hàng chủ động hủy đơn chưa thanh toán",
        });
      } catch (mailError) {
        logger.warn(
          "Guest cancel email failed",
          { orderCode: order.code },
          mailError
        );
      }
    }

    return NextResponse.json({
      message: "Đã hủy đơn hàng và hoàn trả số chỗ thành công!",
    });
  } catch (error) {
    logger.error("POST /api/client/orders/[code]/cancel error:", error);
    return NextResponse.json(
      { message: "Lỗi hệ thống khi hủy đơn hàng" },
      { status: 500 }
    );
  }
}
