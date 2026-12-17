import React, { Suspense } from "react";
import type { Metadata } from "next";
import { queryClientNews } from "@/lib/client-data";
import { NewsListClient } from "@/components/client/NewsListClient";

export const dynamic = "force-dynamic";

const NEWS_TITLE = "Tin Tức & Cẩm Nang Du Lịch";
const NEWS_DESCRIPTION =
  "Khám phá tin tức du lịch mới nhất, kinh nghiệm săn tour giá tốt, lịch trình chi tiết và gợi ý điểm đến hấp dẫn cùng VN.TRAVEL.";

export const metadata: Metadata = {
  title: NEWS_TITLE,
  description: NEWS_DESCRIPTION,
  alternates: {
    canonical: "/news",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "VN.TRAVEL",
    url: "/news",
    title: `${NEWS_TITLE} | VN.TRAVEL`,
    description: NEWS_DESCRIPTION,
  },
};

function firstParam(raw: string | string[] | undefined): string {
  if (Array.isArray(raw)) return (raw[0] || "").trim();
  return (raw || "").trim();
}

function NewsPageFallback() {
  return (
    <div aria-busy="true" aria-label="Đang tải danh sách tin tức">
      <div className="h-[210px] sm:h-[260px] bg-client-deep/90">
        <div className="max-w-[1184px] mx-auto px-4 h-full flex flex-col justify-end pb-7 sm:pb-9 space-y-2.5 animate-pulse">
          <div className="h-3.5 w-40 rounded bg-white/20" />
          <div className="h-8 sm:h-10 w-72 sm:w-96 rounded bg-white/25" />
          <div className="h-4 w-full max-w-[520px] rounded bg-white/15" />
        </div>
      </div>

      <div className="max-w-[1184px] mx-auto px-4 py-8 space-y-7">
        <div className="bg-white rounded-[14px] border border-border-subtle p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-pulse">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4].map((pill) => (
              <div key={pill} className="h-[42px] w-28 rounded-[8px] bg-surface-muted" />
            ))}
          </div>
          <div className="h-[42px] w-full lg:w-[340px] rounded-[8px] bg-surface-muted" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[16px] border border-border-subtle overflow-hidden animate-pulse">
          <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-surface-muted" />
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-3.5">
            <div className="flex items-center gap-3">
              <div className="h-5 w-24 rounded-full bg-surface-muted" />
              <div className="h-4 w-28 rounded bg-surface-muted" />
            </div>
            <div className="h-7 w-5/6 rounded bg-surface-muted" />
            <div className="h-7 w-2/3 rounded bg-surface-muted" />
            <div className="h-4 w-full rounded bg-surface-page" />
            <div className="h-4 w-4/5 rounded bg-surface-page" />
            <div className="pt-2 h-4 w-36 rounded bg-surface-muted" />
          </div>
        </div>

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
      </div>
    </div>
  );
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const category = firstParam(sp.category);
  const keyword = firstParam(sp.keyword);
  const pageRaw = Number(firstParam(sp.page) || 1);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;

  const apiParams = new URLSearchParams();
  if (category) apiParams.set("category", category);
  if (keyword) apiParams.set("keyword", keyword);
  apiParams.set("page", String(page));
  apiParams.set("limit", "7");

  const initialResult = await queryClientNews({
    category: category || undefined,
    keyword: keyword || undefined,
    page,
    limit: 7,
  });

  return (
    <Suspense fallback={<NewsPageFallback />}>
      <NewsListClient initialResult={initialResult} initialQueryKey={apiParams.toString()} />
    </Suspense>
  );
}
