import { NextRequest, NextResponse } from "next/server";
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RefundStatus,
} from "@prisma/client";
import type { OrderStatusEmailKind } from "@/lib/email";

export class OrderUpdateError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface ParsedOrderUpdateInput {
  cancelRequestAction: "APPROVE" | "REJECT" | null;
  fullName: string;
  phone: string;
  email: string | null | undefined;
  note: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  nextStatus: OrderStatus;
  nextRefundStatus: RefundStatus | undefined;
}

export function detectStatusEmailKind(
  prev: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
  },
  next: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
  }
): OrderStatusEmailKind | null {
  if (
    prev.refundStatus !== RefundStatus.REFUNDED &&
    next.refundStatus === RefundStatus.REFUNDED
  ) {
    return "REFUNDED";
  }
  if (
    prev.status !== OrderStatus.CANCELLED &&
    next.status === OrderStatus.CANCELLED
  ) {
    return "CANCELLED";
  }
  const wasApprovedPaid =
    prev.status === OrderStatus.APPROVED &&
    prev.paymentStatus === PaymentStatus.PAID;
  const isApprovedPaid =
    next.status === OrderStatus.APPROVED &&
    next.paymentStatus === PaymentStatus.PAID;
  return !wasApprovedPaid && isApprovedPaid ? "APPROVED_PAID" : null;
}

function pickEnumValue<T extends string>(
  values: readonly T[],
  raw: unknown,
  fallback: T
): T {
  return values.includes(raw as T) ? (raw as T) : fallback;
}

export async function parseOrderUpdateInput(
  req: NextRequest
): Promise<
  | { ok: true; data: ParsedOrderUpdateInput }
  | { ok: false; response: NextResponse }
> {
  let body: Record<string, unknown>;
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        ok: false,
        response: NextResponse.json(
          { message: "Dữ liệu cập nhật đơn hàng không hợp lệ" },
          { status: 400 }
        ),
      };
    }
    body = raw as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Payload JSON không hợp lệ" },
        { status: 400 }
      ),
    };
  }

  const cancelRequestAction =
    body.cancelRequestAction === "APPROVE" ||
    body.cancelRequestAction === "REJECT"
      ? body.cancelRequestAction
      : null;

  const fullName = String(body.fullName || "").trim();
  const phone = String(body.phone || "").trim();
  const email =
    body.email !== undefined
      ? body.email
        ? String(body.email).trim()
        : null
      : undefined;
  const note = body.note ? String(body.note).trim() : null;

  if (!cancelRequestAction && !fullName) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Tên khách hàng không được để trống" },
        { status: 400 }
      ),
    };
  }
  if (!cancelRequestAction && !phone) {
    return {
      ok: false,
      response: NextResponse.json(
        { message: "Số điện thoại không được để trống" },
        { status: 400 }
      ),
    };
  }

  const nextRefundStatus = Object.values(RefundStatus).includes(
    body.refundStatus as RefundStatus
  )
    ? (body.refundStatus as RefundStatus)
    : undefined;

  return {
    ok: true,
    data: {
      cancelRequestAction,
      fullName,
      phone,
      email,
      note,
      paymentMethod: pickEnumValue(
        Object.values(PaymentMethod),
        body.paymentMethod,
        PaymentMethod.CASH
      ),
      paymentStatus: pickEnumValue(
        Object.values(PaymentStatus),
        body.paymentStatus,
        PaymentStatus.UNPAID
      ),
      nextStatus: pickEnumValue(
        Object.values(OrderStatus),
        body.status,
        OrderStatus.INITIAL
      ),
      nextRefundStatus,
    },
  };
}
