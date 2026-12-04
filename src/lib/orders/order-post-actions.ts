import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sendOrderConfirmationEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { signOrderClaimToken } from "@/lib/order-claim";
import type { OrderPassengerInput } from "@/types/ota";
import { isValidCalendarBirthDate } from "@/lib/orders/order-validation";
import type { CreatedOrderWithItems } from "@/lib/orders/order-pricing";

function buildTravelersToCreate(
  userId: string,
  existingTravelers: { fullName: string; birthDate: string }[],
  passengers: OrderPassengerInput[]
): Prisma.SavedTravelerCreateManyInput[] {
  const seenKeys = new Set(
    existingTravelers.map(
      (t) =>
        `${t.fullName.trim().toLowerCase().replace(/\s+/g, " ")}|${t.birthDate.trim()}`
    )
  );
  let remainingSlots = Math.max(0, 20 - existingTravelers.length);
  const toCreate: Prisma.SavedTravelerCreateManyInput[] = [];

  for (const p of passengers) {
    if (remainingSlots <= 0) break;

    const normalizedBirthDate = p.birthDate.trim();
    if (!isValidCalendarBirthDate(normalizedBirthDate)) continue;

    const normalizedFullName = p.fullName.trim().replace(/\s+/g, " ");
    const key = `${normalizedFullName.toLowerCase()}|${normalizedBirthDate}`;
    if (seenKeys.has(key)) continue;

    seenKeys.add(key);
    remainingSlots -= 1;
    const trimmedDoc = p.documentNumber?.trim() || "";
    toCreate.push({
      userId,
      fullName: normalizedFullName,
      gender: p.gender,
      birthDate: normalizedBirthDate,
      defaultTier: p.tier,
      documentNumber: trimmedDoc ? trimmedDoc.slice(0, 30) : null,
      relationship: null,
    });
  }

  return toCreate;
}

export async function saveOrderTravelersBestEffort(
  userId: string,
  passengers: OrderPassengerInput[],
  orderCode: string
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

      const existingTravelers = await tx.savedTraveler.findMany({
        where: { userId },
        select: { fullName: true, birthDate: true },
      });

      const toCreate = buildTravelersToCreate(
        userId,
        existingTravelers,
        passengers
      );

      if (toCreate.length > 0) {
        await tx.savedTraveler.createMany({ data: toCreate });
      }
    });
  } catch (err) {
    // Best-effort saved travelers must never fail order creation
    logger.warn(
      "Best-effort saved travelers sync failed",
      { userId, orderCode },
      err
    );
  }
}

export async function sendOrderConfirmationBestEffort(
  order: CreatedOrderWithItems
): Promise<void> {
  if (!order.email) return;

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const voucherUrl = `${baseUrl}/orders/${encodeURIComponent(
    order.code
  )}/voucher?phone=${encodeURIComponent(order.phone)}`;

  try {
    await sendOrderConfirmationEmail({
      to: order.email,
      orderCode: order.code,
      fullName: order.fullName,
      total: order.total,
      paymentStatus: order.paymentStatus,
      voucherUrl,
      items: order.items,
    });
  } catch (err) {
    // Best-effort email must never block order creation
    logger.warn(
      "Best-effort order confirmation email failed",
      { orderCode: order.code },
      err
    );
  }
}

export function buildGuestOrderClaimToken(
  hasCurrentUser: boolean,
  order: CreatedOrderWithItems | null
): string | undefined {
  if (hasCurrentUser || !order || !order.email || !order.phone) {
    return undefined;
  }

  return signOrderClaimToken({
    orderId: order.id,
    orderCode: order.code,
    email: order.email,
    phone: order.phone,
  });
}
