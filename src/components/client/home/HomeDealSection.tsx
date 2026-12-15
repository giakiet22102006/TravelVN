"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Calendar, Tag } from "lucide-react";
import { TourCard, type TourCardData } from "@/components/client/TourCard";
import { SmartImage } from "@/components/client/SmartImage";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";

const PROMO_BANNERS = [
  {
    title: "Siêu Sale Mùa Hè",
    sub: "Giảm tới 400.000đ với mã TOUR2026",
    badge: "HOT DEAL",
    img: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=90",
    href: "/tours?deal=true",
  },
  {
    title: "Khám Phá Việt Nam",
    sub: "Hành trình Di sản Miền Bắc - Trung - Nam",
    badge: "TRONG NƯỚC",
    img: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=90",
    href: "/tours?category=tour-trong-nuoc",
  },
  {
    title: "Vi Vu Năm Châu",
    sub: "Nhật Bản - Singapore - Châu Âu bay thẳng",
    badge: "NƯỚC NGOÀI",
    img: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=90",
    href: "/tours?category=tour-nuoc-ngoai",
  },
];

interface HomeDealSectionProps {
  dealTours: TourCardData[];
}

export function HomeDealSection({ dealTours }: HomeDealSectionProps) {
  const dealSummary = useMemo(() => {
    let earliestTs = Number.POSITIVE_INFINITY;
    let earliestDate: Date | string | null = null;
    let maxSavings = 0;

    for (const tour of dealTours) {
      const savings =
        tour.priceAdult > 0 && tour.priceNewAdult > 0
          ? Math.max(0, tour.priceAdult - tour.priceNewAdult)
          : 0;
      if (savings > maxSavings) maxSavings = savings;

      if (!tour.departureDate) continue;
      const ts = new Date(tour.departureDate).getTime();
      if (!Number.isNaN(ts) && ts < earliestTs) {
        earliestTs = ts;
        earliestDate = tour.departureDate;
      }
    }

    return {
      count: dealTours.length,
      earliestDate,
      maxSavings,
    };
  }, [dealTours]);

  return (
    <>
      {/* SECTION 2: Last-Minute Deal Box (Misty Sage Woodland Surface) */}
      <section className="max-w-[1184px] mx-auto px-4 mt-8 sm:mt-10">
        <div className="bg-client-soft border border-client-border rounded-[20px] p-5 sm:p-8 shadow-[0_4px_20px_rgba(22,34,41,0.04)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-3 text-ink text-center lg:text-left">
              <span className="inline-block px-3 py-1 rounded-full bg-client-primary/10 text-client-primary text-[12px] font-bold tracking-wide">
                Ưu đãi 2026
              </span>
              <h2 className="text-[26px] sm:text-[30px] font-extrabold leading-tight mt-2.5 text-ink">
                Tour Giờ Chót
              </h2>
              <p className="mt-2 text-[13px] text-ink-muted leading-relaxed">
                Săn ngay hành trình giá tốt mỗi ngày với số lượng chỗ ưu đãi có
                hạn.
              </p>

              <div className="mt-5 space-y-2.5 text-left">
                <div className="bg-white border border-client-border rounded-[10px] px-3.5 py-2.5 shadow-sm flex items-center gap-2.5">
                  <Tag className="w-4 h-4 text-client-primary shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-ink-muted">
                      Đang mở bán ưu đãi
                    </span>
                    <span className="block text-[14px] font-bold text-ink tabular-nums">
                      {dealSummary.count} hành trình giá tốt
                    </span>
                  </div>
                </div>

                {dealSummary.earliestDate && (
                  <div className="bg-white border border-client-border rounded-[10px] px-3.5 py-2.5 shadow-sm flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-client-primary shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[11px] font-medium text-ink-muted">
                        Khởi hành gần nhất
                      </span>
                      <span className="block text-[14px] font-bold text-client-primary tabular-nums">
                        {formatDateVN(dealSummary.earliestDate)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {dealSummary.maxSavings > 0 && (
                <div className="mt-5">
                  <span className="block text-[12px] font-medium text-ink-muted">
                    Tiết kiệm đến
                  </span>
                  <span className="text-[24px] font-extrabold text-client-accent tabular-nums">
                    {formatCurrencyVND(dealSummary.maxSavings)}
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-9">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {dealTours.map((tour) => (
                  <TourCard key={tour.id} tour={tour} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Khuyến Mại Bùng Nổ - Đánh Tan Nóng Bức */}
      <section className="max-w-[1184px] mx-auto px-4 mt-14">
        <h2 className="text-center text-[24px] sm:text-[32px] font-bold text-ink mb-7">
          Khuyến Mại Bùng Nổ - Đánh Tan Nóng Bức
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PROMO_BANNERS.map((banner) => (
            <Link
              key={banner.title}
              href={banner.href}
              className="group relative h-[200px] sm:h-[220px] rounded-[14px] overflow-hidden shadow-md block bg-client-deep"
            >
              <SmartImage
                src={banner.img}
                alt=""
                targetWidth={800}
                quality={82}
                sizes="(max-width: 768px) 100vw, 380px"
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-client-accent text-white text-[10px] font-bold tracking-wider mb-1.5">
                  {banner.badge}
                </span>
                <h3 className="text-[18px] font-bold">{banner.title}</h3>
                <p className="text-[12px] text-white/85 mt-0.5">{banner.sub}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
