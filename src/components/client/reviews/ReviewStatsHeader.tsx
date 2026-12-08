"use client";

import { useMemo } from "react";
import { Lightbulb, Sparkles, Star, ThumbsDown, ThumbsUp } from "lucide-react";
import type { TourReviewsStats } from "@/components/client/TourReviewsSection";

interface ReviewStatsHeaderProps {
  stats: TourReviewsStats;
  ratingFilter: string;
  verifiedOnly: boolean;
  onFilterRating: (nextRating: string, nextVerified: boolean) => void;
}

export function ReviewStatsHeader({
  stats,
  ratingFilter,
  verifiedOnly,
  onFilterRating,
}: ReviewStatsHeaderProps) {
  const aiSummary = stats.aiReviewSummary;

  const breakdownRows = useMemo(() => {
    const total = Math.max(1, stats.reviewCount);
    return ([5, 4, 3, 2, 1] as const).map((star) => {
      const count = stats.ratingBreakdown?.[star] ?? 0;
      const pct = stats.reviewCount > 0 ? Math.round((count / total) * 100) : 0;
      return { star, count, pct };
    });
  }, [stats]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-7">
      {/* Rating Overview */}
      <div className="lg:col-span-5 rounded-[12px] bg-surface-page border border-border-subtle p-5">
        <div className="flex items-center gap-4 pb-4 border-b border-border-subtle">
          <div className="text-center min-w-[92px]">
            <div className="text-[32px] font-extrabold text-client-primary leading-none tabular-nums">
              {stats.reviewCount > 0 ? stats.ratingAvg.toFixed(1) : "—"}
            </div>
            <div className="text-[12px] text-ink-muted mt-1">
              {stats.reviewCount > 0 ? "trên 5 sao" : "Chưa có điểm"}
            </div>
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    stats.reviewCount > 0 && i < Math.round(stats.ratingAvg)
                      ? "fill-client-star text-client-star"
                      : "text-border-strong"
                  }`}
                />
              ))}
            </div>
            <p className="text-[13px] font-semibold text-ink mt-1 tabular-nums">
              {stats.reviewCount > 0
                ? `${stats.reviewCount} đánh giá thực tế`
                : "Chưa có đánh giá nào"}
            </p>
            <p className="text-[12px] text-ink-muted">
              Khách đã đặt tour được gắn huy hiệu xác thực
            </p>
          </div>
        </div>

        <div className="pt-4 space-y-2">
          {breakdownRows.map((row) => {
            const starStr = String(row.star);
            return (
              <button
                key={row.star}
                type="button"
                onClick={() =>
                  onFilterRating(
                    ratingFilter === starStr ? "" : starStr,
                    verifiedOnly
                  )
                }
                className={`w-full flex items-center gap-2.5 text-[12px] py-0.5 rounded hover:bg-white/70 transition-colors tabular-nums ${
                  ratingFilter === starStr
                    ? "font-bold text-client-primary"
                    : "text-ink-muted"
                }`}
              >
                <span className="w-11 text-left inline-flex items-center gap-1">
                  {row.star}
                  <Star className="w-3 h-3 fill-client-star text-client-star" />
                </span>
                <div className="flex-1 h-2 bg-surface-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-client-star rounded-full transition-[width] duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-8 text-right font-semibold tabular-nums">
                  {row.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* AI Review Summary Card */}
      <div className="lg:col-span-7 rounded-[12px] bg-gradient-to-br from-client-soft via-white to-surface-page border border-client-border p-5 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="inline-flex items-center gap-2 text-ink font-bold text-[15px]">
              <span className="w-7 h-7 rounded-lg bg-client-primary text-white inline-flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <span>AI Tóm Tắt Đánh Giá Khách Hàng</span>
            </div>
            {aiSummary && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-client-border text-client-primary">
                {aiSummary.source === "gemini"
                  ? "Gemini AI"
                  : "Smart NLP Summary"}
              </span>
            )}
          </div>

          {aiSummary ? (
            <div className="space-y-3">
              <p className="text-[13px] sm:text-[14px] text-ink leading-relaxed font-medium">
                {aiSummary.overview}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {aiSummary.pros.length > 0 && (
                  <div className="rounded-[10px] bg-status-success-bg/80 border border-status-success-border p-3">
                    <p className="text-[12px] font-bold text-status-success inline-flex items-center gap-1.5 mb-1.5">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>Ưu điểm nổi bật</span>
                    </p>
                    <ul className="space-y-1 text-[12px] text-status-success list-disc pl-4">
                      {aiSummary.pros.map((pro, idx) => (
                        <li key={idx}>{pro}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiSummary.cons.length > 0 && (
                  <div className="rounded-[10px] bg-status-warn-bg/80 border border-status-warn-border p-3">
                    <p className="text-[12px] font-bold text-status-warn inline-flex items-center gap-1.5 mb-1.5">
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>Điểm cần lưu ý</span>
                    </p>
                    <ul className="space-y-1 text-[12px] text-status-warn list-disc pl-4">
                      {aiSummary.cons.map((con, idx) => (
                        <li key={idx}>{con}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {aiSummary.tips && (
                <div className="rounded-[8px] bg-white/90 border border-client-border px-3 py-2 text-[12px] text-ink-muted flex items-start gap-1.5">
                  <Lightbulb className="w-4 h-4 shrink-0 text-client-primary mt-0.5" />
                  <div>
                    <span className="font-bold text-client-primary">
                      Mẹo từ AI:{" "}
                    </span>
                    {aiSummary.tips}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-ink-muted leading-relaxed">
              Tour này chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ trải
              nghiệm để hệ thống AI tổng hợp góc nhìn khách quan cho những du
              khách tiếp theo!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
