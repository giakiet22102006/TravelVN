"use client";

import React from "react";
import Link from "next/link";
import { SmartImage } from "@/components/client/SmartImage";
import type { ClientNewsItem } from "@/lib/client-data";
import { formatDateVN } from "@/lib/format";

const NEWS_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=900&q=80";

interface HomeNewsSectionProps {
  hotNews: ClientNewsItem[];
}

export function HomeNewsSection({ hotNews }: HomeNewsSectionProps) {
  if (hotNews.length === 0) return null;

  const featuredArticle = hotNews.find((a) => a.featured) || hotNews[0];
  const sideArticles = hotNews
    .filter((a) => a.id !== featuredArticle.id)
    .slice(0, 4);

  return (
    <section id="news-section" className="max-w-[1184px] mx-auto px-4 mt-14">
      <h2 className="text-center text-[24px] sm:text-[32px] font-bold text-ink mb-7">
        Tin Tức Mới
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Link
          key={featuredArticle.id}
          href={`/news/${featuredArticle.slug}`}
          className="lg:col-span-5 group bg-white rounded-[16px] overflow-hidden shadow-[0_2px_10px_rgba(22,34,41,0.06)] hover:shadow-[0_10px_24px_rgba(22,34,41,0.11)] border border-border-subtle hover:border-client-border transition-[border-color,box-shadow] duration-200 flex flex-col"
        >
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
            <SmartImage
              src={featuredArticle.avatar || NEWS_FALLBACK_IMAGE}
              alt=""
              targetWidth={900}
              quality={82}
              sizes="(max-width: 1024px) 100vw, 480px"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-client-primary text-white text-[11px] font-bold shadow-sm">
              {featuredArticle.category}
            </span>
          </div>
          <div className="p-5 flex-1 flex flex-col">
            <span className="text-[12px] text-ink-muted font-medium tabular-nums">
              {formatDateVN(featuredArticle.publishedAt)}
            </span>
            <h3 className="mt-1.5 text-[18px] sm:text-[20px] font-bold text-ink group-hover:text-client-primary transition-colors leading-snug">
              {featuredArticle.title}
            </h3>
            <p className="mt-2.5 text-[13px] text-ink-muted leading-relaxed line-clamp-4">
              {featuredArticle.excerpt}
            </p>
          </div>
        </Link>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {sideArticles.map((article) => (
            <Link
              key={article.id}
              href={`/news/${article.slug}`}
              className="group relative h-[210px] sm:h-[225px] rounded-[16px] overflow-hidden shadow-md block bg-client-deep"
            >
              <SmartImage
                src={article.avatar || NEWS_FALLBACK_IMAGE}
                alt=""
                targetWidth={760}
                quality={82}
                sizes="(max-width: 640px) 100vw, 360px"
                className="object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex flex-col justify-end p-4 text-white">
                <span className="text-[11px] text-white/90 tabular-nums">
                  {formatDateVN(article.publishedAt)} · {article.category}
                </span>
                <h3 className="mt-1 text-[14px] sm:text-[15px] font-bold leading-snug line-clamp-2 group-hover:text-client-sun transition-colors">
                  {article.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/news"
          className="inline-flex items-center justify-center px-7 py-2.5 min-h-[44px] rounded-[8px] border border-client-primary text-client-primary hover:bg-client-primary hover:text-white font-semibold text-[15px] transition-colors"
        >
          Xem tất cả tin tức
        </Link>
      </div>
    </section>
  );
}
