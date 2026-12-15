import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/client-auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  normalizeTravelerName,
  parseAndValidateTravelerBody,
  serializeTraveler,
  TravelerApiError,
} from "@/lib/travelers";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập để cập nhật hành khách." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const travelerId = id.trim();
    if (!travelerId) {
      return NextResponse.json(
        { message: "Mã hành khách không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = parseAndValidateTravelerBody(body);
    const normalizedName = normalizeTravelerName(parsed.fullName);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User" WHERE "id" = ${currentUser.id} FOR UPDATE
      `;

      const existingList = await tx.savedTraveler.findMany({
        where: { userId: currentUser.id },
        select: { id: true, fullName: true, birthDate: true },
      });

      const target = existingList.find((t) => t.id === travelerId);
      if (!target) {
        throw new TravelerApiError(404, "Không tìm thấy hành khách.");
      }

      const duplicate = existingList.some(
        (t) =>
          t.id !== travelerId &&
          normalizeTravelerName(t.fullName) === normalizedName &&
          t.birthDate === parsed.birthDate
      );
      if (duplicate) {
        throw new TravelerApiError(
          409,
          "Đã tồn tại hành khách khác có cùng họ tên và ngày sinh."
        );
      }

      return tx.savedTraveler.update({
        where: { id: travelerId },
        data: {
          fullName: parsed.fullName,
          gender: parsed.gender,
          birthDate: parsed.birthDate,
          defaultTier: parsed.defaultTier,
          documentNumber: parsed.documentNumber,
          relationship: parsed.relationship,
        },
      });
    });

    return NextResponse.json({
      message: "Cập nhật hành khách thành công!",
      traveler: serializeTraveler(updated),
    });
  } catch (error) {
    if (error instanceof TravelerApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status }
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { message: "Không tìm thấy hành khách." },
        { status: 404 }
      );
    }
    logger.error("[PUT /api/client/account/travelers/[id]] Error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật hành khách lúc này." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { message: "Vui lòng đăng nhập để xóa hành khách." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const travelerId = id.trim();
    if (!travelerId) {
      return NextResponse.json(
        { message: "Mã hành khách không hợp lệ." },
        { status: 400 }
      );
    }

    const deleted = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "User" WHERE "id" = ${currentUser.id} FOR UPDATE
      `;
      return tx.savedTraveler.deleteMany({
        where: { id: travelerId, userId: currentUser.id },
      });
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { message: "Không tìm thấy hành khách." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Đã xóa hành khách khỏi sổ!",
    });
  } catch (error) {
    logger.error("[DELETE /api/client/account/travelers/[id]] Error:", error);
    return NextResponse.json(
      { message: "Không thể xóa hành khách lúc này." },
      { status: 500 }
    );
  }
}
