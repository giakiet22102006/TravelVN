import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { getUptimeSeconds, isShuttingDown } from "@/lib/runtime-state";

export const dynamic = "force-dynamic";

/**
 * Readiness probe verifying both draining state and PostgreSQL connectivity.
 */
export async function GET() {
  const uptimeSec = getUptimeSeconds();
  const timestamp = new Date().toISOString();
  const headers = { "Cache-Control": "no-store" };

  if (isShuttingDown()) {
    return NextResponse.json(
      {
        status: "draining",
        uptimeSec,
        timestamp,
      },
      { status: 503, headers }
    );
  }

  const startMs = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Math.max(0, Math.round(performance.now() - startMs));

    return NextResponse.json(
      {
        status: "ok",
        db: "connected",
        dbLatencyMs,
        uptimeSec,
        timestamp,
      },
      { status: 200, headers }
    );
  } catch (error) {
    logger.error("Readiness healthcheck DB error", error);
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        timestamp,
      },
      { status: 503, headers }
    );
  }
}
