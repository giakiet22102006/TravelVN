import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { getCurrentUser } from "@/lib/client-auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";
import { detectSafeImageType, StorageService } from "@/lib/storage";
import { logger } from "@/lib/logger";

const ADMIN_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const CLIENT_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const UPLOAD_RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const ADMIN_UPLOAD_LIMIT = 60;
const CLIENT_UPLOAD_LIMIT = 20;

export async function POST(req: NextRequest) {
  try {
    const [admin, user] = await Promise.all([
      getCurrentAdmin(),
      getCurrentUser(),
    ]);

    if (!admin && !user) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    const isAdmin = Boolean(admin);
    const actorKey = isAdmin ? `admin:${admin!.id}` : `user:${user!.id}`;
    const rl = checkRateLimit(
      `upload:${actorKey}:${getClientIp(req)}`,
      isAdmin ? ADMIN_UPLOAD_LIMIT : CLIENT_UPLOAD_LIMIT,
      UPLOAD_RATE_WINDOW_MS
    );
    if (!rl.allowed) {
      return rateLimitExceededResponse(
        rl.retryAfterSec,
        "Bạn đã tải ảnh lên quá nhiều lần, vui lòng thử lại sau."
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { message: "Vui lòng chọn file ảnh hợp lệ" },
        { status: 400 }
      );
    }

    const maxBytes = isAdmin
      ? ADMIN_MAX_FILE_SIZE_BYTES
      : CLIENT_MAX_FILE_SIZE_BYTES;
    const maxLabel = isAdmin ? "10MB" : "5MB";
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json(
        { message: `Dung lượng ảnh phải lớn hơn 0 và tối đa ${maxLabel}` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectSafeImageType(buffer);
    if (!detected) {
      return NextResponse.json(
        { message: "Chỉ hỗ trợ ảnh hợp lệ định dạng JPEG, PNG, GIF hoặc WebP" },
        { status: 400 }
      );
    }

    const result = await StorageService.uploadImage(file, buffer);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("Upload error:", error);
    return NextResponse.json(
      { message: "Lỗi tải ảnh lên hệ thống" },
      { status: 500 }
    );
  }
}
