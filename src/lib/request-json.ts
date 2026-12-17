import { NextRequest, NextResponse } from "next/server";

export type ParsedJsonObjectResult =
  { ok: true; body: Record<string, unknown> } | { ok: false; response: NextResponse };

/**
 * Safely parses a JSON request body and guarantees a plain JSON object.
 * Returns a 400 NextResponse on malformed JSON or non-object payloads
 * (null, array, primitive) so route handlers never return 500 on bad input.
 */
export async function parseJsonObject(
  req: NextRequest,
  invalidMessage = "Payload JSON không hợp lệ"
): Promise<ParsedJsonObjectResult> {
  try {
    const raw: unknown = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {
        ok: false,
        response: NextResponse.json({ message: invalidMessage }, { status: 400 }),
      };
    }
    return { ok: true, body: raw as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ message: invalidMessage }, { status: 400 }),
    };
  }
}
