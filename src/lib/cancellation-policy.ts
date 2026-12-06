export interface CancellationPenaltyInput {
  departureDate: Date | string;
  total: number;
  now?: Date;
}

export interface CancellationPenaltyResult {
  allowed: boolean;
  daysBeforeDeparture: number;
  penaltyPercent: number;
  penaltyAmount: number;
  estimatedRefundAmount: number;
  policyTierLabel: string;
  warningMessage?: string;
}

const MS_PER_DAY = 86_400_000;

function toVietnamCalendarUtcMs(date: Date): number {
  const isoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
  const [year, month, day] = isoDate.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function parseDepartureDate(input: Date | string): Date {
  const parsed = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid departureDate for cancellation policy");
  }
  return parsed;
}

/**
 * Pure cancellation penalty calculator aligned with Vietnam calendar days
 * (`Asia/Ho_Chi_Minh`):
 * - >= 15 days: 0% penalty (100% refund)
 * - 7-14 days: 30% penalty
 * - 3-6 days: 50% penalty
 * - 0-2 days (within 48h): 100% penalty (allowed with non-refundable notice)
 * - < 0 days (already departed): disallowed
 */
export function calculateCancellationPenalty(
  input: CancellationPenaltyInput
): CancellationPenaltyResult {
  const departure = parseDepartureDate(input.departureDate);
  const referenceNow = input.now ?? new Date();
  const safeTotal =
    Number.isFinite(input.total) && input.total > 0 ? Math.round(input.total) : 0;

  const daysBeforeDeparture = Math.round(
    (toVietnamCalendarUtcMs(departure) - toVietnamCalendarUtcMs(referenceNow)) /
      MS_PER_DAY
  );

  if (daysBeforeDeparture < 0) {
    return {
      allowed: false,
      daysBeforeDeparture,
      penaltyPercent: 100,
      penaltyAmount: safeTotal,
      estimatedRefundAmount: 0,
      policyTierLabel: "Tour đã khởi hành — Không thể gửi yêu cầu hủy",
    };
  }

  if (daysBeforeDeparture >= 15) {
    return {
      allowed: true,
      daysBeforeDeparture,
      penaltyPercent: 0,
      penaltyAmount: 0,
      estimatedRefundAmount: safeTotal,
      policyTierLabel: "Hủy trước từ 15 ngày trở lên (Miễn phí, hoàn 100%)",
    };
  }

  if (daysBeforeDeparture >= 7) {
    const penaltyAmount = Math.round(safeTotal * 0.3);
    return {
      allowed: true,
      daysBeforeDeparture,
      penaltyPercent: 30,
      penaltyAmount,
      estimatedRefundAmount: Math.max(0, safeTotal - penaltyAmount),
      policyTierLabel: "Hủy trước 7–14 ngày (Phí hủy 30%)",
    };
  }

  if (daysBeforeDeparture >= 3) {
    const penaltyAmount = Math.round(safeTotal * 0.5);
    return {
      allowed: true,
      daysBeforeDeparture,
      penaltyPercent: 50,
      penaltyAmount,
      estimatedRefundAmount: Math.max(0, safeTotal - penaltyAmount),
      policyTierLabel: "Hủy trước 3–6 ngày (Phí hủy 50%)",
    };
  }

  return {
    allowed: true,
    daysBeforeDeparture,
    penaltyPercent: 100,
    penaltyAmount: safeTotal,
    estimatedRefundAmount: 0,
    policyTierLabel: "Hủy trong vòng 48 giờ trước khởi hành (Phí hủy 100%)",
    warningMessage:
      "Hủy sát ngày khởi hành không được hoàn phí theo chính sách chuẩn. Vui lòng ghi rõ lý do nếu thuộc trường hợp bất khả kháng để CSKH xem xét.",
  };
}
