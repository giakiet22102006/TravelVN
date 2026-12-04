import React from "react";
import { HomePageClient } from "@/components/client/HomePageClient";
import { getHomeHotNews, queryClientTours } from "@/lib/client-data";

export const dynamic = "force-dynamic";

// Strip heavy nested `departures` arrays before passing to the Client Component
// so the homepage RSC payload stays lean and hydrates faster on mobile CPUs.
function toHomeTourCard<T extends { departures?: unknown }>(
  tour: T
): Omit<T, "departures"> {
  const { departures: _ignored, ...rest } = tour;
  void _ignored;
  return rest;
}

export default async function HomePage() {
  const [dealData, domesticData, internationalData, hotNews] =
    await Promise.all([
      queryClientTours({ dealOnly: true, sort: "deal", limit: 3 }),
      queryClientTours({ categorySlug: "tour-trong-nuoc", limit: 4 }),
      queryClientTours({ categorySlug: "tour-nuoc-ngoai", limit: 4 }),
      getHomeHotNews(),
    ]);

  return (
    <HomePageClient
      dealTours={dealData.tours.map(toHomeTourCard)}
      domesticTours={domesticData.tours.map(toHomeTourCard)}
      internationalTours={internationalData.tours.map(toHomeTourCard)}
      hotNews={hotNews}
    />
  );
}
