import { NextResponse } from "next/server";
import openapiSpec from "../../../openapi.json";

export function GET() {
  return NextResponse.json(openapiSpec, {
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
