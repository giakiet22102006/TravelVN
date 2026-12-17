"use client";

import React from "react";
import Link from "next/link";
import { TourCard, type TourCardData } from "@/components/client/TourCard";
import { SmartImage } from "@/components/client/SmartImage";
import { HomeDealSection } from "@/components/client/home/HomeDealSection";
import { HomeHeroSearch } from "@/components/client/home/HomeHeroSearch";
import { HomeNewsSection } from "@/components/client/home/HomeNewsSection";
import type { ClientNewsItem } from "@/lib/client-data";

interface HomePageClientProps {
  dealTours: TourCardData[];
  domesticTours: TourCardData[];
  internationalTours: TourCardData[];
  hotNews: ClientNewsItem[];
}

export function HomePageClient({
  dealTours,
  domesticTours,
  internationalTours,
  hotNews,
}: HomePageClientProps) {
  return (
    <>
      <HomeHeroSearch />

      <HomeDealSection dealTours={dealTours} />

      {/* SECTION 4: Tour Trong Nước */}
      <section className="max-w-[1184px] mx-auto px-4 mt-14">
        <h2 className="text-center text-[24px] sm:text-[32px] font-bold text-ink mb-7">
          Tour Trong Nước
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {domesticTours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/tours?category=tour-trong-nuoc"
            className="inline-flex items-center justify-center px-7 py-2.5 min-h-[44px] rounded-[8px] border border-client-primary text-client-primary hover:bg-client-primary hover:text-white font-semibold text-[15px] transition-colors"
          >
            Xem tất cả tour trong nước
          </Link>
        </div>
      </section>

      {/* Mid Banner */}
      <section className="max-w-[1184px] mx-auto px-4 mt-14">
        <Link
          href="/tours"
          prefetch={false}
          className="relative block h-[180px] sm:h-[220px] rounded-[16px] overflow-hidden shadow-md group bg-client-deep"
        >
          <SmartImage
            src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1280&q=82"
            alt="Khám phá hành trình mới"
            targetWidth={1280}
            quality={82}
            sizes="(max-width: 1200px) 100vw, 1152px"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-client-deep/90 via-client-deep/55 to-transparent flex items-center p-6 sm:p-10">
            <div className="max-w-[520px] text-white">
              <p className="text-[12px] uppercase tracking-widest font-bold text-client-sun">
                VN.TRAVEL EXCLUSIVE
              </p>
              <h3 className="text-[22px] sm:text-[28px] font-bold mt-1 leading-snug">
                Đặt Tour Hôm Nay — Giữ Trọn Ưu Đãi Vé Máy Bay & Resort 5 Sao
              </h3>
            </div>
          </div>
        </Link>
      </section>

      {/* SECTION 5: Tour Nước Ngoài */}
      <section className="max-w-[1184px] mx-auto px-4 mt-14">
        <h2 className="text-center text-[24px] sm:text-[32px] font-bold text-ink mb-7">
          Tour Nước Ngoài
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {internationalTours.map((tour) => (
            <TourCard key={tour.id} tour={tour} />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/tours?category=tour-nuoc-ngoai"
            className="inline-flex items-center justify-center px-7 py-2.5 min-h-[44px] rounded-[8px] border border-client-primary text-client-primary hover:bg-client-primary hover:text-white font-semibold text-[15px] transition-colors"
          >
            Xem tất cả tour nước ngoài
          </Link>
        </div>
      </section>

      <HomeNewsSection hotNews={hotNews} />
    </>
  );
}
