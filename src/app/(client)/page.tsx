import React from "react";
import type { Metadata } from "next";
import { HomePageClient } from "@/components/client/HomePageClient";
import { getHomeHotNews, queryClientTours } from "@/lib/client-data";

export const dynamic = "force-dynamic";

const HOME_TITLE = "VN.TRAVEL — Đặt Tour Du Lịch Trong Nước, Quốc Tế";
const HOME_DESCRIPTION =
  "Đặt tour du lịch trọn gói trong nước và quốc tế cùng VN.TRAVEL. Lịch khởi hành mỗi ngày, giá minh bạch, trợ lý AI 24/7.";

export const metadata: Metadata = {
  title: {
    absolute: HOME_TITLE,
  },
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "VN.TRAVEL",
    url: "/",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
};

// Strip heavy nested `departures` arrays before passing to the Client Component
// so the homepage RSC payload stays lean and hydrates faster on mobile CPUs.
function toHomeTourCard<T extends { departures?: unknown }>(tour: T): Omit<T, "departures"> {
  const { departures: _ignored, ...rest } = tour;
  void _ignored;
  return rest;
}

export default async function HomePage() {
  const [dealData, domesticData, internationalData, hotNews] = await Promise.all([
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
