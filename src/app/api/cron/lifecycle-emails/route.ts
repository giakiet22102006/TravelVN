import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus, RefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  sendPostTripReviewInviteEmail,
  sendPreDepartureReminderEmail,
} from "@/lib/email";
import { buildVoucherVerificationUrl } from "@/lib/qr";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PUBLIC_APP_URL = "https://travel-vn-kappa.vercel.app";

function resolvePublicBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    DEFAULT_PUBLIC_APP_URL;
  return raw.replace(/\/+$/, "");
}

function isValidBearerToken(header: string, secret: string): boolean {
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function processPreDepartureReminders(now: Date): Promise<{
  sent: number;
  skipped: number;
}> {
  const windowEnd = new Date(now.getTime() + 3 * DAY_MS);
  const candidates = await prisma.order.findMany({
    where: {
      deleted: false,
      status: OrderStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      refundStatus: { not: RefundStatus.REFUNDED },
      preDepartureEmailSentAt: null,
      email: { not: null },
      items: {
        some: {
          departureDate: { gte: now, lte: windowEnd },
        },
      },
    },
    include: { items: true },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  let sent = 0;
  let skipped = 0;

  for (const order of candidates) {
    const primaryItem = order.items.find(
      (it) =>
        it.departureDate &&
        it.departureDate >= now &&
        it.departureDate <= windowEnd
    );
    if (!primaryItem?.departureDate || !order.email?.trim()) {
      skipped += 1;
      continue;
    }

    const res = await sendPreDepartureReminderEmail({
      to: order.email,
      orderCode: order.code,
      fullName: order.fullName,
      tourName: primaryItem.name,
      departureDate: primaryItem.departureDate.toISOString(),
      departureLocation: primaryItem.departureLocation,
      departureCode: primaryItem.departureCode,
      airline: primaryItem.airline,
      flightOut: primaryItem.flightOut,
      flightBack: primaryItem.flightBack,
      voucherUrl: buildVoucherVerificationUrl(order.code),
    });

    if (res.sent) {
      await prisma.order.update({
        where: { id: order.id },
        data: { preDepartureEmailSentAt: new Date() },
      });
      sent += 1;
    } else {
      skipped += 1;
    }
  }

  return { sent, skipped };
}

async function processPostTripReviewInvites(now: Date): Promise<{
  sent: number;
  skipped: number;
}> {
  const minEndTime = now.getTime() - 3 * DAY_MS;
  const maxEndTime = now.getTime() - 1 * DAY_MS;
  const baseUrl = resolvePublicBaseUrl();

  const candidates = await prisma.order.findMany({
    where: {
      deleted: false,
      status: OrderStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      refundStatus: { not: RefundStatus.REFUNDED },
      reviewInviteEmailSentAt: null,
      email: { not: null },
      items: {
        some: {
          departureDate: { not: null, lte: new Date(maxEndTime) },
        },
      },
    },
    include: {
      items: {
        include: {
          departure: { select: { returnDate: true } },
          tour: { select: { slug: true, durationDays: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  let sent = 0;
  let skipped = 0;

  for (const order of candidates) {
    const primaryItem = order.items.find(
      (it) => Boolean(it.departureDate) && Boolean(it.tour?.slug)
    );
    if (!primaryItem?.departureDate || !primaryItem.tour?.slug || !order.email?.trim()) {
      continue;
    }

    const durationDays = Math.max(1, primaryItem.tour.durationDays || 3);
    const estimatedEnd =
      primaryItem.departure?.returnDate ??
      new Date(primaryItem.departureDate.getTime() + (durationDays - 1) * DAY_MS);
    const endMs = estimatedEnd.getTime();
    if (endMs < minEndTime || endMs > maxEndTime) {
      continue;
    }

    const reviewUrl = `${baseUrl}/tours/${encodeURIComponent(primaryItem.tour.slug)}#reviews`;
    const res = await sendPostTripReviewInviteEmail({
      to: order.email,
      orderCode: order.code,
      fullName: order.fullName,
      tourName: primaryItem.name,
      reviewUrl,
    });

    if (res.sent) {
      await prisma.order.update({
        where: { id: order.id },
        data: { reviewInviteEmailSentAt: new Date() },
      });
      sent += 1;
    } else {
      skipped += 1;
    }
  }

  return { sent, skipped };
}

export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret && process.env.NODE_ENV === "production") {
      logger.error(
        "GET /api/cron/lifecycle-emails: CRON_SECRET is unset in production"
      );
      return NextResponse.json(
        { message: "Server cron secret is not configured" },
        { status: 500 }
      );
    }

    if (cronSecret) {
      const authHeader = req.headers.get("authorization") || "";
      if (!isValidBearerToken(authHeader, cronSecret)) {
        return NextResponse.json(
          { message: "Unauthorized cron request" },
          { status: 401 }
        );
      }
    }

    const now = new Date();
    const [preDeparture, reviewInvite] = await Promise.all([
      processPreDepartureReminders(now),
      processPostTripReviewInvites(now),
    ]);

    return NextResponse.json({
      ok: true,
      preDepartureSent: preDeparture.sent,
      reviewInviteSent: reviewInvite.sent,
      skipped: preDeparture.skipped + reviewInvite.skipped,
    });
  } catch (error) {
    logger.error("GET /api/cron/lifecycle-emails error:", error);
    return NextResponse.json(
      { message: "Lỗi chạy cron email vòng đời đơn hàng" },
      { status: 500 }
    );
  }
}
