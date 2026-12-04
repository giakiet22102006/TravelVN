"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Award, Gift, Loader2 } from "lucide-react";
import { POINT_VALUE_VND, WELCOME_BONUS_POINTS } from "@/lib/loyalty";
import { formatCurrencyVND } from "@/lib/format";
import type { ClaimSuccessState } from "./types";

interface OrderClaimBannerProps {
  orderCode: string;
  orderEmail: string;
  isAuthenticated: boolean;
  claimToken: string | null;
  claimSuccess: ClaimSuccessState | null;
  quickRegPassword: string;
  onQuickRegPasswordChange: (value: string) => void;
  quickRegLoading: boolean;
  quickRegError: string | null;
  quickRegConflict: boolean;
  onSubmitQuickRegister: (e: React.FormEvent) => void;
}

export function OrderClaimBanner({
  orderCode,
  orderEmail,
  isAuthenticated,
  claimToken,
  claimSuccess,
  quickRegPassword,
  onQuickRegPasswordChange,
  quickRegLoading,
  quickRegError,
  quickRegConflict,
  onSubmitQuickRegister,
}: OrderClaimBannerProps) {
  if (claimSuccess) {
    return (
      <div
        role="status"
        className="mt-6 rounded-[12px] border border-status-success-border bg-status-success-bg p-5 space-y-3"
      >
        <div className="flex items-start gap-3">
          <Award className="w-5 h-5 text-status-success shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[15px] font-bold text-status-success">
              Đã lưu đơn {orderCode} &amp; cộng +{WELCOME_BONUS_POINTS} điểm
              thưởng!
            </p>
            <p className="text-[13px] text-ink">
              {claimSuccess.orderPointsAwarded > 0
                ? `Bạn nhận được +${WELCOME_BONUS_POINTS} điểm chào mừng và +${claimSuccess.orderPointsAwarded.toLocaleString("vi-VN")} điểm từ đơn hàng (tổng +${claimSuccess.totalPointsAdded.toLocaleString("vi-VN")} điểm = ${formatCurrencyVND(claimSuccess.totalPointsAdded * POINT_VALUE_VND)}).`
                : `Tài khoản của bạn đã được kích hoạt với +${WELCOME_BONUS_POINTS} điểm thưởng (${formatCurrencyVND(WELCOME_BONUS_POINTS * POINT_VALUE_VND)}) cho lần đặt tiếp theo.`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 pl-8">
          <Link
            href="/account/orders"
            className="px-4 py-2 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold transition-colors"
          >
            Xem đơn hàng của tôi
          </Link>
          <Link
            href="/account"
            className="px-4 py-2 rounded-[8px] border border-client-border bg-white text-client-primary hover:bg-client-soft text-[13px] font-semibold transition-colors"
          >
            Ví điểm &amp; Hạng thành viên
          </Link>
        </div>
      </div>
    );
  }

  if (isAuthenticated || !claimToken) {
    return null;
  }

  const loginClaimHref = `/login?next=/account/orders&claimToken=${encodeURIComponent(claimToken)}`;

  return (
    <div className="mt-6 rounded-[12px] border border-client-border bg-client-soft p-5 space-y-3.5">
      <div className="flex items-start gap-3">
        <Gift className="w-5 h-5 text-client-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-[15px] sm:text-[16px] font-bold text-client-primary">
            Tạo mật khẩu lưu đơn {orderCode} &amp; nhận ngay +
            {WELCOME_BONUS_POINTS} điểm thưởng ={" "}
            {formatCurrencyVND(WELCOME_BONUS_POINTS * POINT_VALUE_VND)}
          </h2>
          <p className="text-[12.5px] text-ink-muted">
            Email liên kết: <strong className="text-ink">{orderEmail}</strong>.
            Chỉ cần tạo mật khẩu 1 lần để lưu đơn này vào tài khoản, xem
            e-Voucher mọi lúc và tích điểm hoàn tiền.
          </p>
        </div>
      </div>

      <form
        onSubmit={onSubmitQuickRegister}
        className="flex flex-col sm:flex-row gap-2.5 sm:items-center"
      >
        <input
          type="password"
          minLength={6}
          required
          autoComplete="new-password"
          aria-label="Mật khẩu mới để lưu đơn"
          value={quickRegPassword}
          onChange={(e) => onQuickRegPasswordChange(e.target.value)}
          placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
          className="flex-1 h-[42px] px-3.5 rounded-[8px] border border-strong bg-white text-[13.5px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
        />
        <button
          type="submit"
          disabled={quickRegLoading}
          className="h-[42px] px-5 rounded-[8px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-60 text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors shrink-0"
        >
          {quickRegLoading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Tạo mật khẩu &amp; Lưu đơn</span>
        </button>
      </form>

      {quickRegError && (
        <div
          role="alert"
          className={`rounded-[8px] border px-3.5 py-2.5 text-[12.5px] font-medium ${
            quickRegConflict
              ? "bg-status-warn-bg border-status-warn-border text-status-warn"
              : "bg-status-danger-bg border-status-danger-border text-status-danger"
          }`}
        >
          <p>{quickRegError}</p>
          {quickRegConflict && (
            <Link
              href={loginClaimHref}
              className="mt-1.5 inline-flex items-center gap-1 font-bold text-client-primary hover:underline"
            >
              Đã có tài khoản? Đăng nhập để lưu đơn
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}

      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <Link
          href={loginClaimHref}
          className="font-semibold text-client-primary hover:underline inline-flex items-center gap-1"
        >
          <span>Đã có tài khoản? Đăng nhập để lưu đơn</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <span className="text-ink-muted">
          Không bắt buộc — bạn vẫn có thể xem e-Voucher ngay bên dưới.
        </span>
      </div>
    </div>
  );
}
