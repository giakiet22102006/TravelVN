"use client";

import Link from "next/link";
import {
  Award,
  Check,
  Coins,
  Copy,
  Gift,
  History,
  Lock,
  Tag,
  Users,
} from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import type { LoyaltyTransactionItem, MemberTierInfo } from "@/types/ota";
import { TIER_STYLES, TX_TYPE_META, type MemberCouponItem } from "./types";

interface LoyaltyOverviewSectionProps {
  loyaltyPoints: number;
  lifetimePoints: number;
  tierInfo: MemberTierInfo;
  paidOrderCount: number;
  coupons: MemberCouponItem[];
  transactions: LoyaltyTransactionItem[];
  loyaltyLoading: boolean;
  copiedCode: string | null;
  onCopyCoupon: (code: string) => void;
}

export function LoyaltyOverviewSection({
  loyaltyPoints,
  lifetimePoints,
  tierInfo,
  paidOrderCount,
  coupons,
  transactions,
  loyaltyLoading,
  copiedCode,
  onCopyCoupon,
}: LoyaltyOverviewSectionProps) {
  const tierStyle = TIER_STYLES[tierInfo.tier];

  return (
    <>
      {/* Tier & Points Wallet Card */}
      <section className="bg-white rounded-[16px] border border-subtle p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-subtle">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-client-primary" />
            <h2 className="text-[18px] font-bold text-ink">
              Hạng Thành Viên &amp; Ví Điểm
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1 rounded-full border ${tierStyle.badgeCls}`}
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span>{tierInfo.label}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-[12px] bg-client-soft/60 border border-client-border p-4 space-y-1">
            <p className="text-[12px] font-medium text-ink-muted">
              Điểm khả dụng
            </p>
            <p className="text-[24px] font-extrabold text-client-primary tabular-nums">
              {loyaltyPoints.toLocaleString("vi-VN")} điểm
            </p>
            <p className="text-[13px] font-bold text-client-accent tabular-nums">
              = {formatCurrencyVND(loyaltyPoints * 1000)}
            </p>
          </div>

          <div className="rounded-[12px] bg-surface-page border border-subtle p-4 space-y-1">
            <p className="text-[12px] font-medium text-ink-muted">
              Tổng điểm tích lũy
            </p>
            <p className="text-[22px] font-extrabold text-ink tabular-nums">
              {lifetimePoints.toLocaleString("vi-VN")} điểm
            </p>
            <p className="text-[12px] text-ink-muted tabular-nums">
              Đơn đã thanh toán: {paidOrderCount} đơn
            </p>
          </div>

          <div className="rounded-[12px] bg-surface-page border border-subtle p-4 flex flex-col justify-between gap-2">
            <p className="text-[12px] text-ink-muted">
              Tích 1% giá trị mỗi đơn thanh toán, đổi 1 điểm = 1.000đ (tối đa
              20% đơn hàng).
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/account/travelers"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-client-primary hover:underline"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Sổ hành khách</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-ink">
              {tierInfo.nextTier
                ? `Tiến độ lên ${tierStyle.nextLabel}`
                : "Bạn đã đạt hạng thành viên cao nhất"}
            </span>
            <span className="text-ink-muted tabular-nums font-medium">
              {tierInfo.nextTier && tierInfo.nextTierMinPoints !== null
                ? `${lifetimePoints.toLocaleString("vi-VN")} / ${tierInfo.nextTierMinPoints.toLocaleString("vi-VN")} điểm (${tierInfo.progressPercent}%)`
                : `${tierInfo.progressPercent}%`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={tierInfo.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Tiến độ nâng hạng thành viên"
            className="w-full h-2.5 rounded-full bg-surface-muted border border-subtle overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-client-primary transition-all"
              style={{ width: `${tierInfo.progressPercent}%` }}
            />
          </div>
          <p className="text-[12px] text-ink-muted tabular-nums">
            {tierInfo.nextTier
              ? `Cần thêm ${tierInfo.pointsToNext.toLocaleString("vi-VN")} điểm tích lũy để lên ${tierStyle.nextLabel}.`
              : "Tận hưởng trọn vẹn mọi mã ưu đãi và đặc quyền Thành viên Vàng."}
          </p>
        </div>
      </section>

      {/* Member-Exclusive Coupons Card */}
      <section className="bg-white rounded-[16px] border border-subtle p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-subtle">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-client-primary" />
            <h2 className="text-[18px] font-bold text-ink">
              Ưu Đãi Thành Viên
            </h2>
          </div>
          <Link
            href="/cart"
            className="text-[13px] font-semibold text-client-primary hover:underline"
          >
            Đặt tour ngay →
          </Link>
        </div>

        <span role="status" className="sr-only">
          {copiedCode ? `Đã sao chép mã ${copiedCode}` : ""}
        </span>

        {loyaltyLoading && coupons.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-[118px] rounded-[12px] bg-surface-muted border border-subtle animate-pulse"
              />
            ))}
          </div>
        ) : coupons.length === 0 ? (
          <p className="text-[13px] text-ink-muted">
            Hiện chưa có mã ưu đãi khả dụng.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {coupons.map((coupon) => {
              const unlocked = coupon.eligibility.eligible;
              const isCopied = copiedCode === coupon.code;
              return (
                <div
                  key={coupon.code}
                  className={`rounded-[12px] border p-4 flex flex-col justify-between gap-3 ${
                    coupon.memberOnly
                      ? "bg-surface-page border-client-border"
                      : "bg-white border-subtle"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 h-6 px-2.5 rounded-[6px] bg-client-soft border border-client-border text-client-primary text-[12px] font-bold leading-none tracking-wide">
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span>{coupon.code}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 h-6 text-[11px] font-semibold leading-none px-2.5 rounded-full border ${
                          unlocked
                            ? "bg-status-success-bg border-status-success-border text-status-success"
                            : "bg-status-warn-bg border-status-warn-border text-status-warn"
                        }`}
                      >
                        {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                        <span>{unlocked ? "Sẵn sàng" : "Chưa mở khóa"}</span>
                      </span>
                    </div>
                    <p className="text-[14px] font-bold text-ink">
                      {coupon.title}
                    </p>
                    <p className="text-[12px] text-ink-muted leading-relaxed">
                      {coupon.description}
                    </p>
                    {!unlocked && coupon.eligibility.reason && (
                      <p className="text-[11px] font-medium text-status-warn">
                        {coupon.eligibility.reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-subtle">
                    <button
                      type="button"
                      onClick={() => onCopyCoupon(coupon.code)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-client-border bg-client-soft text-client-primary hover:bg-client-border/40 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-status-success" />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Sao chép mã</span>
                        </>
                      )}
                    </button>
                    <Link
                      href="/cart"
                      className="text-[12px] font-semibold text-client-primary hover:underline"
                    >
                      Dùng ngay
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Loyalty Transaction Ledger Card */}
      <section className="bg-white rounded-[16px] border border-subtle p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-subtle">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-client-primary" />
            <h2 className="text-[18px] font-bold text-ink">
              Lịch Sử Điểm Thưởng
            </h2>
          </div>
          <span className="text-[12px] text-ink-muted tabular-nums">
            20 giao dịch gần nhất
          </span>
        </div>

        {loyaltyLoading && transactions.length === 0 ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-[52px] rounded-[10px] bg-surface-muted border border-subtle animate-pulse"
              />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <p className="text-[13px] text-ink-muted py-2">
            Chưa có giao dịch điểm thưởng nào. Đặt tour hoặc liên kết đơn hàng
            để bắt đầu tích điểm!
          </p>
        ) : (
          <div className="divide-y divide-subtle">
            {transactions.map((tx) => {
              const meta = TX_TYPE_META[tx.type] ?? {
                label: tx.type,
                badgeCls: "bg-surface-muted text-ink-muted border-subtle",
              };
              const isPositive = tx.points > 0;
              return (
                <div
                  key={tx.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeCls}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[12px] text-ink-muted tabular-nums">
                        {formatDateTimeVN(tx.createdAt)}
                      </span>
                    </div>
                    <p className="text-[13px] text-ink">{tx.description}</p>
                  </div>
                  <span
                    className={`text-[14px] font-bold tabular-nums shrink-0 ${
                      isPositive ? "text-status-success" : "text-status-danger"
                    }`}
                  >
                    {isPositive
                      ? `+${tx.points.toLocaleString("vi-VN")}`
                      : tx.points.toLocaleString("vi-VN")}{" "}
                    điểm
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
