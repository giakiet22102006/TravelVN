"use client";

import React from "react";
import { Link2, Loader2 } from "lucide-react";

interface GuestOrderClaimCardProps {
  claimCode: string;
  claimPhone: string;
  claiming: boolean;
  feedback: { type: "success" | "error"; text: string } | null;
  onCodeChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function GuestOrderClaimCard({
  claimCode,
  claimPhone,
  claiming,
  feedback,
  onCodeChange,
  onPhoneChange,
  onSubmit,
}: GuestOrderClaimCardProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="bg-white rounded-[16px] border border-subtle p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center gap-2">
        <Link2 className="w-4 h-4 text-client-primary shrink-0" />
        <h2 className="text-[15px] font-bold text-ink">
          Liên kết đơn đặt vãng lai
        </h2>
      </div>
      <p className="text-[12px] text-ink-muted">
        Bạn từng đặt tour khi chưa đăng nhập? Nhập mã đơn và số điện thoại để
        đồng bộ đơn về tài khoản và nhận điểm tích lũy.
      </p>

      {feedback && (
        <div
          role="alert"
          className={`p-3 rounded-[10px] text-[13px] font-medium ${
            feedback.type === "success"
              ? "bg-status-success-bg text-status-success border border-status-success-border"
              : "bg-status-danger-bg text-status-danger border border-status-danger-border"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-5">
          <label
            htmlFor="claim-order-code"
            className="block text-[12px] font-semibold text-ink mb-1"
          >
            Mã đơn hàng
          </label>
          <input
            id="claim-order-code"
            type="text"
            required
            value={claimCode}
            onChange={(e) => onCodeChange(e.target.value)}
            placeholder="Ví dụ: OD123456"
            className="block w-full h-[40px] px-3 rounded-[8px] border border-strong text-[13px] text-ink uppercase tabular-nums placeholder:normal-case placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
          />
        </div>
        <div className="sm:col-span-4">
          <label
            htmlFor="claim-order-phone"
            className="block text-[12px] font-semibold text-ink mb-1"
          >
            Số điện thoại đặt đơn
          </label>
          <input
            id="claim-order-phone"
            type="tel"
            required
            value={claimPhone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="0912345678"
            className="block w-full h-[40px] px-3 rounded-[8px] border border-strong text-[13px] text-ink tabular-nums placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={claiming}
            className="w-full h-[40px] px-4 rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 disabled:opacity-60"
          >
            {claiming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Liên kết đơn</span>
          </button>
        </div>
      </div>
    </form>
  );
}
