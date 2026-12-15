import { ALL_PERMISSION_KEYS } from "./permissions";

const VALID_PERMISSIONS = new Set(ALL_PERMISSION_KEYS);

export function parseNonNegativeInt(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

export function parseClampedInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

export function parseOptionalDate(
  raw: unknown,
  fieldLabel: string
): Date | null | { error: string } {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return null;
  }
  const parsed = new Date(String(raw));
  if (Number.isNaN(parsed.getTime())) {
    return { error: `${fieldLabel} không hợp lệ` };
  }
  return parsed;
}

export function parseTourTags(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw.map((v) => String(v))
    : typeof raw === "string"
      ? raw.split(",")
      : [];
  const normalized = list.map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(normalized)).slice(0, 20);
}

export function parsePolicyList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => String(v || "").trim())
    .filter(Boolean)
    .slice(0, 30);
}

export function sanitizePermissions(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<string>();
  for (const val of input) {
    const key = String(val);
    if (VALID_PERMISSIONS.has(key)) {
      unique.add(key);
    }
  }
  return Array.from(unique);
}
