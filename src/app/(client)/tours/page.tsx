import React, { Suspense } from "react";
import type { Metadata } from "next";
import { queryClientTours } from "@/lib/client-data";
import { ToursCatalogClient } from "@/components/client/ToursCatalogClient";

export const dynamic = "force-dynamic";

const TOURS_TITLE = "Danh Sách Tour Du Lịch";
const TOURS_DESCRIPTION =
  "Khám phá hàng trăm tour du lịch trong nước và quốc tế khởi hành mỗi ngày tại VN.TRAVEL. Lọc theo điểm đến, ngày khởi hành, mức giá và săn ưu đãi giờ chót.";

export const metadata: Metadata = {
  title: TOURS_TITLE,
  description: TOURS_DESCRIPTION,
  alternates: {
    canonical: "/tours",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "VN.TRAVEL",
    url: "/tours",
    title: `${TOURS_TITLE} | VN.TRAVEL`,
    description: TOURS_DESCRIPTION,
  },
};

function firstParam(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) return (raw[0] || "").trim();
  return (raw || "").trim();
}

function parsePositiveInt(val: string, fallback = 0): number {
  if (!val) return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function buildToursApiParams(fields: {
  category: string;
  destination: string;
  departureLocation: string;
  departureDate: string;
  adult: number;
  child: number;
  baby: number;
  priceRange: string;
  dealOnly: boolean;
  sort: string;
  page: number;
}): string {
  const apiParams = new URLSearchParams();
  if (fields.category) apiParams.set("category", fields.category);
  if (fields.destination) apiParams.set("destination", fields.destination);
  if (fields.departureLocation) {
    apiParams.set("departureLocation", fields.departureLocation);
  }
  if (fields.departureDate) apiParams.set("departureDate", fields.departureDate);
  if (fields.adult > 0) apiParams.set("adult", String(fields.adult));
  if (fields.child > 0) apiParams.set("child", String(fields.child));
  if (fields.baby > 0) apiParams.set("baby", String(fields.baby));
  if (fields.priceRange) apiParams.set("priceRange", fields.priceRange);
  if (fields.dealOnly) apiParams.set("deal", "true");
  if (fields.sort) apiParams.set("sort", fields.sort);
  apiParams.set("page", String(fields.page));
  apiParams.set("limit", "9");
  return apiParams.toString();
}

function parseToursPageParams(sp: Record<string, string | string[] | undefined>) {
  const category = firstParam(sp.category);
  const destination = firstParam(sp.destination) || firstParam(sp.keyword);
  const departureLocation = firstParam(sp.departureLocation);
  const departureDate = firstParam(sp.departureDate);
  const adult = parsePositiveInt(firstParam(sp.adult), 0);
  const child = parsePositiveInt(firstParam(sp.child), 0);
  const baby = parsePositiveInt(firstParam(sp.baby), 0);
  const priceRange = firstParam(sp.priceRange);
  const dealRaw = firstParam(sp.deal).toLowerCase();
  const dealOnly = dealRaw === "true" || dealRaw === "1";
  const sort = firstParam(sp.sort);
  const page = Math.max(1, parsePositiveInt(firstParam(sp.page), 1));

  const initialQueryKey = buildToursApiParams({
    category,
    destination,
    departureLocation,
    departureDate,
    adult,
    child,
    baby,
    priceRange,
    dealOnly,
    sort,
    page,
  });

  return {
    initialQueryKey,
    queryInput: {
      categorySlug: category || undefined,
      destination: destination || undefined,
      departureLocation: departureLocation || undefined,
      departureDate: departureDate || undefined,
      adult,
      child,
      baby,
      priceRange: priceRange || undefined,
      dealOnly,
      sort: sort || undefined,
      page,
      limit: 9,
    },
  };
}

export default async function ToursPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { initialQueryKey, queryInput } = parseToursPageParams(sp);
  const initialResult = await queryClientTours(queryInput);

  return (
    <Suspense
      fallback={
        <div className="max-w-[1184px] mx-auto px-4 py-12">
          <div className="h-[220px] rounded-[12px] bg-white border border-border-subtle animate-pulse mb-6" />
        </div>
      }
    >
      <ToursCatalogClient initialResult={initialResult} initialQueryKey={initialQueryKey} />
    </Suspense>
  );
}
