import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { getClientIp } from "./rate-limit";
import { logger } from "./logger";

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|pwd|token|secret|otp|apikey|api_key|authorization|cookie|privatekey|private_key)/i;
const MAX_DEPTH = 5;
const MAX_STRING_LEN = 500;
const MAX_ARRAY_LEN = 50;

function sanitizeValue(
  value: unknown,
  depth: number,
  seen: WeakSet<object>
): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean" || typeof value === "number") {
    return Number.isFinite(value) || typeof value === "boolean" ? value : null;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value === "string") {
    return value.length > MAX_STRING_LEN
      ? `${value.slice(0, MAX_STRING_LEN)}...[truncated]`
      : value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (depth >= MAX_DEPTH) {
    return "[MaxDepth]";
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LEN)
      .map((item) => sanitizeValue(item, depth + 1, seen));
  }
  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = sanitizeValue(entry, depth + 1, seen);
      }
    }
    return result;
  }
  return String(value);
}

/**
 * Redacts sensitive keys (password, token, secret, otp, etc.) recursively
 * and strips circular references before persisting audit metadata to JSONB.
 */
export function redactAuditMeta(
  meta: Record<string, unknown> | null | undefined
): Prisma.InputJsonObject {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
    return {};
  }
  const sanitized = sanitizeValue(meta, 0, new WeakSet<object>());
  return (sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)
    ? sanitized
    : {}) as Prisma.InputJsonObject;
}

export interface AuditActor {
  id?: string | null;
  email?: string | null;
  role?: string | null;
}

export interface RecordAuditLogInput {
  actor?: AuditActor | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  meta?: Record<string, unknown> | null;
  req?: NextRequest | null;
  ip?: string | null;
  requestId?: string | null;
}

/**
 * Fail-safe audit logger for sensitive admin and security mutations.
 * Never throws so an audit DB hiccup cannot break the primary business action.
 */
export async function recordAuditLog(
  input: RecordAuditLogInput
): Promise<void> {
  try {
    const ip =
      input.ip !== undefined
        ? input.ip
        : input.req
          ? getClientIp(input.req)
          : null;
    const requestId =
      input.requestId !== undefined
        ? input.requestId
        : input.req?.headers.get("x-request-id")?.trim() || null;

    await prisma.auditLog.create({
      data: {
        actorId: input.actor?.id ?? null,
        actorEmail: input.actor?.email ?? null,
        actorRole: input.actor?.role ?? null,
        action: input.action.trim().slice(0, 100),
        targetType: input.targetType.trim().slice(0, 80),
        targetId: input.targetId ? String(input.targetId).slice(0, 120) : null,
        meta: redactAuditMeta(input.meta),
        ip: ip ? ip.slice(0, 80) : null,
        requestId: requestId ? requestId.slice(0, 120) : null,
      },
    });
  } catch (error) {
    logger.warn(
      "AuditLog persistence failed (non-fatal)",
      {
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
      },
      error
    );
  }
}
