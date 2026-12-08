import { NextRequest, NextResponse } from "next/server";
import { ContactType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimitAsync,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VN_PHONE_REGEX = /^(\+84|0)[0-9]{8,10}$/;

function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s.-]/g, "");
}

function parseContactType(raw: unknown): ContactType | null {
  if (raw === undefined || raw === null || raw === "") {
    return ContactType.NEWSLETTER;
  }
  const normalized = String(raw).trim().toUpperCase();
  if (normalized === "NEWSLETTER") return ContactType.NEWSLETTER;
  if (normalized === "TOUR_INQUIRY") return ContactType.TOUR_INQUIRY;
  if (normalized === "CALLBACK") return ContactType.CALLBACK;
  return null;
}

function optionalTrimmed(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function parseGuestCount(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return null;
  return Math.min(500, Math.floor(num));
}

async function handleNewsletter(body: Record<string, unknown>) {
  const email = String(body.email || "").trim().toLowerCase();
  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { message: "Vui lòng nhập địa chỉ email hợp lệ" },
      { status: 400 }
    );
  }

  const existing = await prisma.contact.findFirst({
    where: { email, type: ContactType.NEWSLETTER, deleted: false },
  });

  if (existing) {
    return NextResponse.json(
      {
        message: "Email của bạn đã được đăng ký nhận tin khuyến mãi trước đó!",
        contact: existing,
      },
      { status: 201 }
    );
  }

  const contact = await prisma.contact.create({
    data: { type: ContactType.NEWSLETTER, email },
  });

  return NextResponse.json(
    {
      message: "Đăng ký nhận bản tin thành công!",
      contact,
    },
    { status: 201 }
  );
}

async function handleInquiry(type: ContactType, body: Record<string, unknown>) {
  const fullName = optionalTrimmed(body.fullName, 100);
  if (!fullName || fullName.length < 2) {
    return NextResponse.json(
      { message: "Vui lòng nhập họ tên hợp lệ (tối thiểu 2 ký tự)" },
      { status: 400 }
    );
  }

  const rawPhone = typeof body.phone === "string" ? body.phone : "";
  const phone = normalizePhone(rawPhone);
  if (!phone || !VN_PHONE_REGEX.test(phone)) {
    return NextResponse.json(
      { message: "Vui lòng nhập số điện thoại Việt Nam hợp lệ" },
      { status: 400 }
    );
  }

  const rawEmail = optionalTrimmed(body.email, 160)?.toLowerCase() ?? null;
  if (rawEmail && !EMAIL_REGEX.test(rawEmail)) {
    return NextResponse.json(
      { message: "Địa chỉ email không đúng định dạng" },
      { status: 400 }
    );
  }

  const contact = await prisma.contact.create({
    data: {
      type,
      fullName,
      phone,
      email: rawEmail,
      tourId: optionalTrimmed(body.tourId, 64),
      tourName: optionalTrimmed(body.tourName, 200),
      departureDate: optionalTrimmed(body.departureDate, 40),
      guestCount: parseGuestCount(body.guestCount),
      message: optionalTrimmed(body.message, 1500),
    },
  });

  return NextResponse.json(
    {
      message:
        type === ContactType.CALLBACK
          ? "Đã nhận yêu cầu gọi lại! Tư vấn viên VN.TRAVEL sẽ liên hệ trong ít phút."
          : "Đã gửi yêu cầu tư vấn thành công! Đội ngũ VN.TRAVEL sẽ liên hệ sớm nhất.",
      contact,
    },
    { status: 201 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = await checkRateLimitAsync(
      `client:contacts:${ip}`,
      6,
      10 * 60 * 1000
    );
    if (!limit.allowed) {
      return rateLimitExceededResponse(
        limit.retryAfterSec,
        "Bạn gửi yêu cầu quá nhanh, vui lòng thử lại sau vài phút."
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const type = parseContactType(body.type);
    if (!type) {
      return NextResponse.json(
        { message: "Loại yêu cầu liên hệ không hợp lệ" },
        { status: 400 }
      );
    }

    if (type === ContactType.NEWSLETTER) {
      return await handleNewsletter(body);
    }
    return await handleInquiry(type, body);
  } catch (error) {
    logger.error("POST /api/client/contacts error:", error);
    return NextResponse.json(
      { message: "Lỗi hệ thống khi gửi thông tin liên hệ" },
      { status: 500 }
    );
  }
}
