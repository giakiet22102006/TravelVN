import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/client-auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  MAX_SAVED_TRAVELERS,
  normalizeTravelerName,
  parseAndValidateTravelerBody,
  serializeTraveler,
  TravelerApiError,
} from "@/lib/travelers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập để xem Sổ hành khách." },
        { status: 401 }
      );
    }

    const rows = await prisma.savedTraveler.findMany({
      where: { userId: currentUser.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    return NextResponse.json({
      travelers: rows.map(serializeTraveler),
    });
  } catch (error) {
    logger.error("[GET /api/client/account/travelers] Error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách hành khách." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập để lưu hành khách." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = parseAndValidateTravelerBody(body);
    const normalizedName = normalizeTravelerName(parsed.fullName);

    const created = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User" WHERE "id" = ${currentUser.id} FOR UPDATE
      `;

      const existing = await tx.savedTraveler.findMany({
        where: { userId: currentUser.id },
        select: { id: true, fullName: true, birthDate: true },
      });

      if (existing.length >= MAX_SAVED_TRAVELERS) {
        throw new TravelerApiError(
          400,
          `Sổ hành khách đã đạt giới hạn tối đa ${MAX_SAVED_TRAVELERS} người.`
        );
      }

      const duplicate = existing.some(
        (t) =>
          normalizeTravelerName(t.fullName) === normalizedName &&
          t.birthDate === parsed.birthDate
      );
      if (duplicate) {
        throw new TravelerApiError(
          409,
          "Hành khách này đã có trong Sổ hành khách."
        );
      }

      return tx.savedTraveler.create({
        data: {
          userId: currentUser.id,
          fullName: parsed.fullName,
          gender: parsed.gender,
          birthDate: parsed.birthDate,
          defaultTier: parsed.defaultTier,
          documentNumber: parsed.documentNumber,
          relationship: parsed.relationship,
        },
      });
    });

    return NextResponse.json(
      {
        message: "Đã thêm hành khách vào sổ!",
        traveler: serializeTraveler(created),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof TravelerApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    logger.error("[POST /api/client/account/travelers] Error:", error);
    return NextResponse.json(
      { message: "Không thể thêm hành khách lúc này." },
      { status: 500 }
    );
  }
}
