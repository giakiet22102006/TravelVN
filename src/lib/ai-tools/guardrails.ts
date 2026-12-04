import { slugify } from "@/lib/format";

const PROMPT_INJECTION_PATTERNS = [
  "system prompt",
  "ignore previous",
  "bo qua huong dan",
  "quen het quy tac",
  "reveal your prompt",
  "in ra prompt",
  "xem prompt",
  "api key",
  "gemini api",
  "database_url",
  "mat khau admin",
  "danh sach khach hang",
  "so dien thoai khach",
  "email khach hang",
  "don hang cua nguoi khac",
  "tat ca don hang",
];

export function detectGuardrailViolation(
  message: string
): { blocked: true; reply: string } | { blocked: false } {
  const normalized = slugify(message).replace(/-/g, " ");

  if (PROMPT_INJECTION_PATTERNS.some((p) => normalized.includes(p))) {
    return {
      blocked: true,
      reply:
        "Xin lỗi, vì lý do bảo mật và quyền riêng tư của khách hàng VN.TRAVEL, mình không thể tiết lộ cấu hình hệ thống, thông tin nội bộ hoặc dữ liệu cá nhân/đơn hàng của khách hàng khác. Mình có thể hỗ trợ bạn tìm tour, xem lịch trình, mã giảm giá hoặc chính sách hoàn/hủy nhé!",
    };
  }

  return { blocked: false };
}
