import { NextResponse } from "next/server";
import { getUptimeSeconds, isShuttingDown } from "@/lib/runtime-state";

export const dynamic = "force-dynamic";

/**
 * Fast liveness probe (zero DB/network I/O).
 * Returns 503 when the process is draining after SIGTERM so orchestrators
 * stop routing new traffic before the container exits.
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

  return NextResponse.json(
    {
      status: "ok",
      uptimeSec,
      timestamp,
    },
    { status: 200, headers }
  );
}
