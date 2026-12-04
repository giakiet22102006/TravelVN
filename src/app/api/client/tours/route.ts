import { NextRequest, NextResponse } from "next/server";
import { queryClientTours } from "@/lib/client-data";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

function parsePositiveInt(val: string | null, fallback = 0): number {
  if (!val) return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const dealParam = searchParams.get("deal")?.trim().toLowerCase();
    const rawTags = searchParams
      .getAll("tags")
      .flatMap((chunk) => chunk.split(","))
      .map((tag) => tag.trim())
      .filter(Boolean);

    const result = await queryClientTours({
      categorySlug: searchParams.get("category") || undefined,
      keyword: searchParams.get("keyword") || undefined,
      destination: searchParams.get("destination") || undefined,
      departureLocation: searchParams.get("departureLocation") || undefined,
      departureDate: searchParams.get("departureDate") || undefined,
      departureMonth: searchParams.get("departureMonth") || undefined,
      adult: parsePositiveInt(searchParams.get("adult"), 0),
      child: parsePositiveInt(searchParams.get("child"), 0),
      baby: parsePositiveInt(searchParams.get("baby"), 0),
      priceRange: searchParams.get("priceRange") || undefined,
      minPrice: parsePositiveInt(searchParams.get("minPrice"), 0) || undefined,
      maxPrice: parsePositiveInt(searchParams.get("maxPrice"), 0) || undefined,
      durationBucket: searchParams.get("durationBucket") || undefined,
      vehicle: searchParams.get("vehicle") || undefined,
      hotelStar: parsePositiveInt(searchParams.get("hotelStar"), 0) || undefined,
      tags: rawTags.length > 0 ? rawTags : undefined,
      dealOnly: dealParam === "true" || dealParam === "1",
      sort: searchParams.get("sort") || undefined,
      page: parsePositiveInt(searchParams.get("page"), 1),
      limit: parsePositiveInt(searchParams.get("limit"), 9),
    });

    return NextResponse.json(result);
  } catch (error) {
    logger.error("GET /api/client/tours error:", error);
    return NextResponse.json(
      { message: "Lỗi tải danh sách tour" },
      { status: 500 }
    );
  }
}
