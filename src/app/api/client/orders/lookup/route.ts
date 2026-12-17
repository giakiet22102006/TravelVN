import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { parseJsonObject } from "@/lib/request-json";
import { logger } from "@/lib/logger";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

const GENERIC_NOT_FOUND_MESSAGE = "Không tìm thấy đơn hàng khớp với mã và số điện thoại đã nhập";

async function parseLookupPayload(
  req: NextRequest
): Promise<{ ok: true; code: string; phone: string } | { ok: false; response: NextResponse }> {
  const parsed = await parseJsonObject(req);
  if (!parsed.ok) return parsed;

  const { body } = parsed;
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  if (!code || !phone) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          message: "Vui lòng nhập đầy đủ mã đơn hàng và số điện thoại đặt tour",
        },
        { status: 400 }
      ),
    };
  }
  return { ok: true, code, phone };
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = await checkRateLimitAsync(`client:order-lookup:${ip}`, 10, 5 * 60 * 1000);
    if (!limit.allowed) {
      return rateLimitExceededResponse(
        limit.retryAfterSec,
        "Bạn tra cứu quá nhanh, vui lòng thử lại sau vài phút."
      );
    }

    const payload = await parseLookupPayload(req);
    if (!payload.ok) {
      return payload.response;
    }

    await releaseExpiredOrderHolds({ orderCode: payload.code });

    const order = await prisma.order.findFirst({
      where: {
        code: { equals: payload.code, mode: "insensitive" },
        deleted: false,
      },
      include: {
        items: true,
      },
    });

    if (!order || normalizePhone(payload.phone) !== normalizePhone(order.phone)) {
      return NextResponse.json({ message: GENERIC_NOT_FOUND_MESSAGE }, { status: 404 });
    }

    const canCancel =
      order.status === OrderStatus.INITIAL && order.paymentStatus === PaymentStatus.UNPAID;

    const voucherUrl = `/orders/${encodeURIComponent(
      order.code
    )}/voucher?phone=${encodeURIComponent(order.phone)}`;

    return NextResponse.json({
      order: {
        id: order.id,
        code: order.code,
        fullName: order.fullName,
        phone: order.phone,
        email: order.email,
        note: order.note,
        status: order.status,
        paymentStatus: order.paymentStatus,
        refundStatus: order.refundStatus,
        paymentMethod: order.paymentMethod,
        subTotal: order.subTotal,
        discount: order.discount,
        couponCode: order.couponCode,
        pointsRedeemed: order.pointsRedeemed,
        pointsDiscount: order.pointsDiscount,
        pointsEarned: order.pointsEarned,
        total: order.total,
        expiresAt: order.expiresAt,
        paidAt: order.paidAt,
        createdAt: order.createdAt,
        canCancel,
        voucherUrl,
        items: order.items.map((item) => ({
          id: item.id,
          tourId: item.tourId,
          departureCode: item.departureCode,
          airline: item.airline,
          flightOut: item.flightOut,
          flightBack: item.flightBack,
          name: item.name,
          avatar: item.avatar,
          departureDate: item.departureDate,
          departureLocation: item.departureLocation,
          quantityAdult: item.quantityAdult,
          quantityChild: item.quantityChild,
          quantityBaby: item.quantityBaby,
          singleRoomCount: item.singleRoomCount,
          singleRoomSurcharge: item.singleRoomSurcharge,
        })),
      },
    });
  } catch (error) {
    logger.error("POST /api/client/orders/lookup error:", error);
    return NextResponse.json({ message: "Lỗi hệ thống khi tra cứu đơn hàng" }, { status: 500 });
  }
}
