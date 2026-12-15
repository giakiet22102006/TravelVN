import type { SavedTraveler } from "@prisma/client";
import type { SavedTravelerItem } from "@/types/ota";

export const MAX_SAVED_TRAVELERS = 20;

const VALID_GENDERS = new Set<SavedTravelerItem["gender"]>([
  "MALE",
  "FEMALE",
  "OTHER",
]);
const VALID_TIERS = new Set<SavedTravelerItem["defaultTier"]>([
  "ADULT",
  "CHILD",
  "BABY",
]);

export class TravelerApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface ParsedTravelerInput {
  fullName: string;
  gender: SavedTravelerItem["gender"];
  birthDate: string;
  defaultTier: SavedTravelerItem["defaultTier"];
  documentNumber: string | null;
  relationship: string | null;
}

export function serializeTraveler(row: SavedTraveler): SavedTravelerItem {
  return {
    id: row.id,
    fullName: row.fullName,
    gender: row.gender as SavedTravelerItem["gender"],
    birthDate: row.birthDate,
    defaultTier: row.defaultTier as SavedTravelerItem["defaultTier"],
    documentNumber: row.documentNumber,
    relationship: row.relationship,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function normalizeTravelerName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function parseOptionalText(
  value: unknown,
  fieldLabel: string,
  maxLen: number
): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new TravelerApiError(400, `${fieldLabel} không hợp lệ.`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    throw new TravelerApiError(
      400,
      `${fieldLabel} không được vượt quá ${maxLen} ký tự.`
    );
  }
  return trimmed;
}

export function parseValidatedBirthDate(raw: unknown): string {
  const birthDate = typeof raw === "string" ? raw.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw new TravelerApiError(
      400,
      "Ngày sinh phải đúng định dạng YYYY-MM-DD."
    );
  }

  const [year, month, day] = birthDate.split("-").map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    throw new TravelerApiError(400, "Ngày sinh không hợp lệ.");
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    throw new TravelerApiError(400, "Ngày sinh không tồn tại trên lịch.");
  }

  const todayVN = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  if (birthDate > todayVN) {
    throw new TravelerApiError(
      400,
      "Ngày sinh không được lớn hơn ngày hiện tại."
    );
  }

  return birthDate;
}

export function parseAndValidateTravelerBody(
  body: unknown
): ParsedTravelerInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new TravelerApiError(400, "Dữ liệu hành khách không hợp lệ.");
  }

  const record = body as Record<string, unknown>;

  if (typeof record.fullName !== "string") {
    throw new TravelerApiError(400, "Họ tên hành khách không hợp lệ.");
  }
  const fullName = record.fullName.trim().replace(/\s+/g, " ");
  if (fullName.length < 2 || fullName.length > 100) {
    throw new TravelerApiError(
      400,
      "Họ tên hành khách phải từ 2 đến 100 ký tự."
    );
  }

  const genderRaw =
    typeof record.gender === "string"
      ? record.gender.trim().toUpperCase()
      : "";
  if (!VALID_GENDERS.has(genderRaw as SavedTravelerItem["gender"])) {
    throw new TravelerApiError(
      400,
      "Giới tính phải là MALE, FEMALE hoặc OTHER."
    );
  }
  const gender = genderRaw as SavedTravelerItem["gender"];

  const tierRaw =
    typeof record.defaultTier === "string"
      ? record.defaultTier.trim().toUpperCase()
      : "";
  if (!VALID_TIERS.has(tierRaw as SavedTravelerItem["defaultTier"])) {
    throw new TravelerApiError(
      400,
      "Nhóm khách phải là ADULT, CHILD hoặc BABY."
    );
  }
  const defaultTier = tierRaw as SavedTravelerItem["defaultTier"];

  const birthDate = parseValidatedBirthDate(record.birthDate);
  const documentNumber = parseOptionalText(
    record.documentNumber,
    "Số CCCD / Hộ chiếu",
    30
  );
  const relationship = parseOptionalText(
    record.relationship,
    "Quan hệ",
    50
  );

  return {
    fullName,
    gender,
    birthDate,
    defaultTier,
    documentNumber,
    relationship,
  };
}
