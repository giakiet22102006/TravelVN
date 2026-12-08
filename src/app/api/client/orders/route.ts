import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/client-auth";
import { revalidateClientToursCache } from "@/lib/cache-tags";
import { InsufficientPointsError } from "@/lib/loyalty";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import {
  checkRateLimitAsync,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { OrderValidationError } from "@/lib/orders/order-errors";
import { parseAndValidateOrderRequest } from "@/lib/orders/order-validation";
import { createOrderWithRetry } from "@/lib/orders/order-pricing";
import {
  buildGuestOrderClaimToken,
  saveOrderTravelersBestEffort,
  sendOrderConfirmationBestEffort,
} from "@/lib/orders/order-post-actions";

async function parseOrderBody(
  req: NextRequest
): Promise<Record<string, unknown> | NextResponse> {
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json(
        { message: "Dữ liệu đơn hàng không hợp lệ" },
        { status: 400 }
      );
    }
    return raw as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { message: "Payload JSON không hợp lệ" },
      { status: 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`client-order:${ip}`, 6, 5 * 60 * 1000);
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn tạo đơn hàng quá nhanh, vui lòng thử lại sau ít phút."
      );
    }

    const bodyOrError = await parseOrderBody(req);
    if (bodyOrError instanceof NextResponse) {
      return bodyOrError;
    }

    const validated = parseAndValidateOrderRequest(bodyOrError);
    const currentUser = await getCurrentUser();

    if (validated.requestedRedeemPoints > 0 && !currentUser) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập để sử dụng điểm thưởng" },
        { status: 401 }
      );
    }

    // Release expired holds before reserving stock so stale holds don't block valid bookings
    await releaseExpiredOrderHolds();

    const { order, passengersSnapshot } = await createOrderWithRetry(
      validated,
      currentUser?.id ?? null
    );

    revalidateClientToursCache();

    if (validated.saveTravelers && currentUser && order) {
      await saveOrderTravelersBestEffort(
        currentUser.id,
        passengersSnapshot,
        order.code
      );
    }

    if (order) {
      await sendOrderConfirmationBestEffort(order);
    }

    const claimToken = buildGuestOrderClaimToken(Boolean(currentUser), order);

    return NextResponse.json(
      {
        message: "Đặt tour thành công!",
        order,
        ...(claimToken ? { claimToken } : {}),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    if (error instanceof InsufficientPointsError) {
      return NextResponse.json(
        { message: error.message, code: error.code },
        { status: error.status }
      );
    }
    logger.error("POST /api/client/orders error", error);
    return NextResponse.json(
      { message: "Lỗi hệ thống khi tạo đơn đặt tour" },
      { status: 500 }
    );
  }
}
