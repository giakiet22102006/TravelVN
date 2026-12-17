import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus, RefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isValidBearerToken, resolvePublicBaseUrl } from "@/lib/cron-auth";
import {
  isEmailDeliveryConfigured,
  sendPostTripReviewInviteEmail,
  sendPreDepartureReminderEmail,
  type SendEmailResult,
} from "@/lib/email";
import { buildVoucherVerificationUrl } from "@/lib/qr";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH_SIZE = 50;
const MAX_SEND_PER_RUN = 50;
const MAX_REVIEW_SCAN_PER_RUN = 500;
const MAX_TOUR_DURATION_WINDOW_DAYS = 30;

type LifecycleEmailField = "preDepartureEmailSentAt" | "reviewInviteEmailSentAt";

function buildClaimWhere(orderId: string, field: LifecycleEmailField, expectedValue: Date | null) {
  return field === "preDepartureEmailSentAt"
    ? { id: orderId, preDepartureEmailSentAt: expectedValue }
    : { id: orderId, reviewInviteEmailSentAt: expectedValue };
}

function buildClaimData(field: LifecycleEmailField, value: Date | null) {
  return field === "preDepartureEmailSentAt"
    ? { preDepartureEmailSentAt: value }
    : { reviewInviteEmailSentAt: value };
}

/**
 * Atomically claim the lifecycle email slot before calling Resend so overlapping
 * cron runs cannot double-send. Rolls back to `null` if delivery fails so the
 * next cron run can retry safely.
 */
async function claimAndDeliverEmail(
  orderId: string,
  field: LifecycleEmailField,
  claimedAt: Date,
  deliver: () => Promise<SendEmailResult>
): Promise<"sent" | "skipped"> {
  const claimed = await prisma.order.updateMany({
    where: buildClaimWhere(orderId, field, null),
    data: buildClaimData(field, claimedAt),
  });
  if (claimed.count === 0) {
    return "skipped";
  }

  let res: SendEmailResult;
  try {
    res = await deliver();
  } catch (err) {
    await prisma.order
      .updateMany({
        where: buildClaimWhere(orderId, field, claimedAt),
        data: buildClaimData(field, null),
      })
      .catch((rollbackErr) => {
        logger.error("Failed to rollback lifecycle email claim", rollbackErr, {
          orderId,
          field,
        });
      });
    throw err;
  }

  if (!res.sent) {
    await prisma.order.updateMany({
      where: buildClaimWhere(orderId, field, claimedAt),
      data: buildClaimData(field, null),
    });
    return "skipped";
  }

  return "sent";
}

async function processPreDepartureReminders(now: Date): Promise<{
  sent: number;
  skipped: number;
}> {
  if (!isEmailDeliveryConfigured()) {
    return { sent: 0, skipped: 0 };
  }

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
    take: BATCH_SIZE,
  });

  let sent = 0;
  let skipped = 0;

  for (const order of candidates) {
    const primaryItem = order.items.find(
      (it) => it.departureDate && it.departureDate >= now && it.departureDate <= windowEnd
    );
    if (!primaryItem?.departureDate || !order.email?.trim()) {
      skipped += 1;
      continue;
    }

    const departureDateIso = primaryItem.departureDate.toISOString();
    const outcome = await claimAndDeliverEmail(order.id, "preDepartureEmailSentAt", now, () =>
      sendPreDepartureReminderEmail({
        to: order.email,
        orderCode: order.code,
        fullName: order.fullName,
        tourName: primaryItem.name,
        departureDate: departureDateIso,
        departureLocation: primaryItem.departureLocation,
        departureCode: primaryItem.departureCode,
        airline: primaryItem.airline,
        flightOut: primaryItem.flightOut,
        flightBack: primaryItem.flightBack,
        voucherUrl: buildVoucherVerificationUrl(order.code),
      })
    );

    if (outcome === "sent") {
      sent += 1;
    } else {
      skipped += 1;
    }
  }

  return { sent, skipped };
}

async function fetchReviewInviteCandidates(
  departureLowerBound: Date,
  departureUpperBound: Date,
  take: number,
  lastId?: string
) {
  return prisma.order.findMany({
    where: {
      deleted: false,
      status: OrderStatus.APPROVED,
      paymentStatus: PaymentStatus.PAID,
      refundStatus: { not: RefundStatus.REFUNDED },
      reviewInviteEmailSentAt: null,
      email: { not: null },
      items: {
        some: {
          departureDate: {
            gte: departureLowerBound,
            lte: departureUpperBound,
          },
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
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
    ...(lastId ? { cursor: { id: lastId }, skip: 1 } : {}),
  });
}

type ReviewInviteCandidate = Awaited<ReturnType<typeof fetchReviewInviteCandidates>>[number];

function findEligibleReviewItem(
  order: ReviewInviteCandidate,
  minEndTime: number,
  maxEndTime: number
): { tourName: string; tourSlug: string } | null {
  if (!order.email?.trim()) {
    return null;
  }

  const primaryItem = order.items.find((it) => Boolean(it.departureDate) && Boolean(it.tour?.slug));
  if (!primaryItem?.departureDate || !primaryItem.tour?.slug) {
    return null;
  }

  const durationDays = Math.max(1, primaryItem.tour.durationDays || 3);
  const estimatedEnd =
    primaryItem.departure?.returnDate ??
    new Date(primaryItem.departureDate.getTime() + (durationDays - 1) * DAY_MS);
  const endMs = estimatedEnd.getTime();
  if (endMs < minEndTime || endMs > maxEndTime) {
    return null;
  }

  return { tourName: primaryItem.name, tourSlug: primaryItem.tour.slug };
}

async function deliverReviewInviteBatch(
  candidates: ReviewInviteCandidate[],
  now: Date,
  minEndTime: number,
  maxEndTime: number,
  baseUrl: string,
  remainingSendBudget: number
): Promise<{ sent: number; skipped: number }> {
  let sent = 0;
  let skipped = 0;

  for (const order of candidates) {
    if (sent >= remainingSendBudget) {
      break;
    }

    const eligible = findEligibleReviewItem(order, minEndTime, maxEndTime);
    if (!eligible) {
      continue;
    }

    const reviewUrl = `${baseUrl}/tours/${encodeURIComponent(eligible.tourSlug)}#reviews`;
    const outcome = await claimAndDeliverEmail(order.id, "reviewInviteEmailSentAt", now, () =>
      sendPostTripReviewInviteEmail({
        to: order.email,
        orderCode: order.code,
        fullName: order.fullName,
        tourName: eligible.tourName,
        reviewUrl,
      })
    );

    if (outcome === "sent") {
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
  if (!isEmailDeliveryConfigured()) {
    return { sent: 0, skipped: 0 };
  }

  const minEndTime = now.getTime() - 3 * DAY_MS;
  const maxEndTime = now.getTime() - 1 * DAY_MS;
  const departureLowerBound = new Date(minEndTime - MAX_TOUR_DURATION_WINDOW_DAYS * DAY_MS);
  const departureUpperBound = new Date(maxEndTime);
  const baseUrl = resolvePublicBaseUrl();

  let sent = 0;
  let skipped = 0;
  let scanned = 0;
  let lastId: string | undefined;

  // Bounded cursor pagination prevents >3-day-old orders from starving newer trips.
  while (scanned < MAX_REVIEW_SCAN_PER_RUN && sent < MAX_SEND_PER_RUN) {
    const take = Math.min(BATCH_SIZE, MAX_REVIEW_SCAN_PER_RUN - scanned);
    const candidates = await fetchReviewInviteCandidates(
      departureLowerBound,
      departureUpperBound,
      take,
      lastId
    );
    if (candidates.length === 0) {
      break;
    }

    scanned += candidates.length;
    lastId = candidates[candidates.length - 1].id;

    const batchResult = await deliverReviewInviteBatch(
      candidates,
      now,
      minEndTime,
      maxEndTime,
      baseUrl,
      MAX_SEND_PER_RUN - sent
    );
    sent += batchResult.sent;
    skipped += batchResult.skipped;

    if (candidates.length < take) {
      break;
    }
  }

  return { sent, skipped };
}

export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    if (!cronSecret && process.env.NODE_ENV === "production") {
      logger.error("GET /api/cron/lifecycle-emails: CRON_SECRET is unset in production");
      return NextResponse.json(
        { message: "Server cron secret is not configured" },
        { status: 500 }
      );
    }

    if (cronSecret) {
      const authHeader = req.headers.get("authorization") || "";
      if (!isValidBearerToken(authHeader, cronSecret)) {
        return NextResponse.json({ message: "Unauthorized cron request" }, { status: 401 });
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
    return NextResponse.json({ message: "Lỗi chạy cron email vòng đời đơn hàng" }, { status: 500 });
  }
}
