import { NextRequest, NextResponse } from "next/server";
import { processSignedPaymentWebhook } from "@/lib/payment-webhook";
import { checkRateLimitAsync, getClientIp, rateLimitExceededResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BODY_BYTES = 65_536;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateLimit = await checkRateLimitAsync(`webhook:payment:${ip}`, 60, 60_000);
    if (!rateLimit.allowed) {
      return rateLimitExceededResponse(rateLimit.retryAfterSec);
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BODY_BYTES) {
      return NextResponse.json(
        { message: "Payload webhook vượt quá giới hạn cho phép" },
        { status: 413 }
      );
    }

    const signatureHeader = req.headers.get("x-webhook-signature") || "";
    const result = await processSignedPaymentWebhook(rawBody, signatureHeader, {
      clientIp: ip,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    logger.error("POST /api/webhooks/payment error:", error);
    return NextResponse.json({ message: "Lỗi xử lý webhook thanh toán" }, { status: 500 });
  }
}
