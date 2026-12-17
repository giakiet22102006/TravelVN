import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/client-auth";
import { releaseExpiredOrderHolds } from "@/lib/order-holds";
import {
  isPaymentSandboxEnabled,
  processSignedPaymentWebhook,
  signWebhookPayload,
} from "@/lib/payment-webhook";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

function isOrderAccessAuthorized(
  order: { userId: string | null; phone: string } | null,
  currentUser: { id: string } | null,
  phoneQuery: string
): boolean {
  if (!order) return false;
  if (currentUser && order.userId === currentUser.id) return true;
  return Boolean(phoneQuery.trim() && normalizePhone(phoneQuery) === normalizePhone(order.phone));
}

async function extractOptionalPhoneFromBody(req: NextRequest): Promise<string> {
  try {
    const body: unknown = await req.json();
    if (
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      typeof (body as Record<string, unknown>).phone === "string"
    ) {
      return (body as Record<string, unknown>).phone as string;
    }
    return "";
  } catch {
    return "";
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`client:order-status-get:${ip}`, 60, 60 * 1000);
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn kiểm tra trạng thái đơn quá nhanh, vui lòng thử lại sau."
      );
    }

    const { code } = await params;
    const orderCode = decodeURIComponent(code || "").trim();
    if (!orderCode) {
      return NextResponse.json({ message: "Thiếu mã đơn hàng" }, { status: 400 });
    }

    const phoneQuery = req.nextUrl.searchParams.get("phone") || "";
    const currentUser = await getCurrentUser();
    if (!currentUser && !phoneQuery.trim()) {
      return NextResponse.json(
        { message: "Không có quyền xem trạng thái đơn hàng này" },
        { status: 401 }
      );
    }

    await releaseExpiredOrderHolds({ orderCode });

    const order = await prisma.order.findFirst({
      where: { code: orderCode, deleted: false },
      select: {
        code: true,
        userId: true,
        phone: true,
        status: true,
        paymentStatus: true,
        refundStatus: true,
        paymentMethod: true,
        total: true,
        pointsEarned: true,
        expiresAt: true,
        paidAt: true,
      },
    });

    if (!order || !isOrderAccessAuthorized(order, currentUser, phoneQuery)) {
      return NextResponse.json(
        { message: "Không tìm thấy đơn hàng khớp với thông tin xác thực" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      order: {
        code: order.code,
        status: order.status,
        paymentStatus: order.paymentStatus,
        refundStatus: order.refundStatus,
        paymentMethod: order.paymentMethod,
        total: order.total,
        pointsEarned: order.pointsEarned,
        expiresAt: order.expiresAt,
        paidAt: order.paidAt,
      },
      sandboxEnabled: isPaymentSandboxEnabled(),
    });
  } catch (error) {
    logger.error("GET /api/client/orders/[code]/status error:", error);
    return NextResponse.json({ message: "Lỗi kiểm tra trạng thái thanh toán" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimitAsync(`client:order-status-post:${ip}`, 10, 5 * 60 * 1000);
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn thao tác quá nhanh, vui lòng thử lại sau."
      );
    }

    if (!isPaymentSandboxEnabled()) {
      return NextResponse.json(
        { message: "Chế độ mô phỏng thanh toán Sandbox đã tắt trên môi trường này" },
        { status: 403 }
      );
    }

    const { code } = await params;
    const orderCode = decodeURIComponent(code || "").trim();
    if (!orderCode) {
      return NextResponse.json({ message: "Thiếu mã đơn hàng" }, { status: 400 });
    }

    const bodyPhone = await extractOptionalPhoneFromBody(req);
    const phoneQuery = bodyPhone || req.nextUrl.searchParams.get("phone") || "";
    const currentUser = await getCurrentUser();
    if (!currentUser && !phoneQuery.trim()) {
      return NextResponse.json(
        { message: "Không có quyền thao tác đơn hàng này" },
        { status: 401 }
      );
    }

    const order = await prisma.order.findFirst({
      where: { code: orderCode, deleted: false },
      select: {
        code: true,
        userId: true,
        phone: true,
        total: true,
      },
    });

    if (!order || !isOrderAccessAuthorized(order, currentUser, phoneQuery)) {
      return NextResponse.json(
        { message: "Không tìm thấy đơn hàng khớp với thông tin xác thực" },
        { status: 403 }
      );
    }

    const rawBody = JSON.stringify({
      eventId: `SANDBOX_${order.code}_${Date.now()}`,
      orderCode: order.code,
      amount: order.total,
      provider: "SANDBOX_VIETQR",
    });

    const signature = signWebhookPayload(rawBody);
    const result = await processSignedPaymentWebhook(rawBody, signature);
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    logger.error("POST /api/client/orders/[code]/status error:", error);
    return NextResponse.json({ message: "Lỗi mô phỏng thanh toán sandbox" }, { status: 500 });
  }
}
