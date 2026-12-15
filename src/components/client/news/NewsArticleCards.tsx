"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Calendar, Eye, Sparkles } from "lucide-react";
import { SmartImage } from "@/components/client/SmartImage";
import type { ClientNewsItem } from "@/lib/client-data";
import { formatDateVN } from "@/lib/format";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1000&q=85";

export function NewsLoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {[1, 2, 3, 4, 5, 6].map((idx) => (
        <div
          key={idx}
          className="rounded-[14px] bg-white border border-border-subtle overflow-hidden animate-pulse"
        >
          <div className="aspect-[16/10] bg-surface-muted" />
          <div className="p-5 space-y-3">
            <div className="h-3.5 bg-surface-muted rounded w-1/3" />
            <div className="h-5 bg-surface-muted rounded w-5/6" />
            <div className="h-4 bg-surface-page rounded w-full" />
            <div className="h-4 bg-surface-page rounded w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FeaturedNewsCard({ article }: { article: ClientNewsItem }) {
  return (
    <Link
      href={`/news/${article.slug}`}
      className="group grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[16px] border border-border-subtle hover:border-client-border overflow-hidden shadow-[0_2px_10px_rgba(22,34,41,0.06)] hover:shadow-[0_10px_24px_rgba(22,34,41,0.11)] transition-[border-color,box-shadow] duration-200"
    >
      <div className="lg:col-span-6 relative aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-surface-muted overflow-hidden">
        <SmartImage
          src={article.avatar || FALLBACK_IMAGE}
          alt={article.title}
          targetWidth={1100}
          quality={85}
          priority
          sizes="(max-width: 1024px) 100vw, 590px"
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <span className="absolute top-3.5 left-3.5 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-client-sun text-client-deep text-[12px] font-extrabold shadow">
          <Sparkles className="w-3.5 h-3.5" />
          TIN NỔI BẬT
        </span>
      </div>

      <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center">
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-ink-muted tabular-nums">
          <span className="px-2.5 py-0.5 rounded-full bg-client-soft text-client-primary font-bold">
            {article.category}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatDateVN(article.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" />
            {article.views.toLocaleString("vi-VN")} lượt đọc
          </span>
        </div>

        <h2 className="mt-3 text-[22px] sm:text-[26px] font-bold text-ink group-hover:text-client-primary leading-snug transition-colors">
          {article.title}
        </h2>

        <p className="mt-3 text-[14px] text-ink-muted leading-relaxed line-clamp-4">
          {article.excerpt}
        </p>

        <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-bold text-client-primary transition-colors">
          <span>Đọc bài viết chi tiết</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </span>
      </div>
    </Link>
  );
}

export function NewsArticleCard({ article }: { article: ClientNewsItem }) {
  return (
    <Link
      href={`/news/${article.slug}`}
      className="group bg-white rounded-[14px] border border-border-subtle hover:border-client-border overflow-hidden shadow-[0_2px_10px_rgba(22,34,41,0.06)] hover:shadow-[0_10px_24px_rgba(22,34,41,0.11)] transition-[border-color,box-shadow] duration-200 flex flex-col"
    >
      <div className="relative aspect-[16/10] w-full bg-surface-muted overflow-hidden">
        <SmartImage
          src={article.avatar || FALLBACK_IMAGE}
          alt={article.title}
          targetWidth={760}
          quality={82}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
          className="object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-[11px] font-semibold">
          {article.category}
        </span>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-[12px] text-ink-muted tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatDateVN(article.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" />
            {article.views.toLocaleString("vi-VN")}
          </span>
        </div>

        <h3 className="mt-2 text-[16px] sm:text-[17px] font-bold text-ink group-hover:text-client-primary line-clamp-2 min-h-[46px] leading-snug transition-colors">
          {article.title}
        </h3>

        <p className="mt-2 text-[13px] text-ink-muted line-clamp-3 leading-relaxed">
          {article.excerpt}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between text-[13px] font-semibold text-client-primary">
          <span>Đọc tiếp</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </Link>
  );
}
