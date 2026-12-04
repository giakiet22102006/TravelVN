"use client";

import React from "react";
import { ArrowLeft, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import {
  BankTransferInfoBox,
  MomoInfoBox,
} from "@/components/client/BankTransferInfoBox";
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethodType,
} from "./types";

interface PaymentSectionProps {
  paymentMethod: PaymentMethodType;
  onPaymentMethodChange: (method: PaymentMethodType) => void;
  finalTotal: number;
  agreedTerms: boolean;
  onAgreedTermsChange: (checked: boolean) => void;
  agreedTermsError?: string;
  submitError: string | null;
  submitting: boolean;
  hasCheckedItems: boolean;
  onBackToStep2: () => void;
}

const PAYMENT_METHODS: PaymentMethodType[] = [
  "BANK_TRANSFER",
  "MOMO",
  "CASH",
];

export function PaymentSection({
  paymentMethod,
  onPaymentMethodChange,
  finalTotal,
  agreedTerms,
  onAgreedTermsChange,
  agreedTermsError,
  submitError,
  submitting,
  hasCheckedItems,
  onBackToStep2,
}: PaymentSectionProps) {
  return (
    <>
      {/* Payment Method */}
      <div>
        <h2 className="text-[17px] font-bold text-ink mb-3 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-client-primary" />
          <span>Chọn phương thức thanh toán</span>
        </h2>

        <div className="space-y-2.5 text-[14px]">
          {PAYMENT_METHODS.map((method) => (
            <label
              key={method}
              className={`flex items-center gap-3 p-3.5 rounded-[10px] border cursor-pointer transition-colors ${
                paymentMethod === method
                  ? "border-client-border bg-client-soft font-semibold text-client-primary"
                  : "border-subtle hover:border-strong text-ink"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value={method}
                checked={paymentMethod === method}
                onChange={() => onPaymentMethodChange(method)}
                className="w-4 h-4 accent-client-primary"
              />
              <span>{PAYMENT_METHOD_LABELS[method]}</span>
            </label>
          ))}
        </div>

        {paymentMethod === "BANK_TRANSFER" && (
          <BankTransferInfoBox amount={finalTotal} />
        )}
        {paymentMethod === "MOMO" && <MomoInfoBox />}
      </div>

      {/* Mandatory Terms Checkbox */}
      <div className="rounded-[12px] border border-subtle bg-surface-page p-4 space-y-2">
        <label className="flex items-start gap-3 cursor-pointer text-[13.5px] text-ink">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => onAgreedTermsChange(e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-client-primary rounded shrink-0"
          />
          <span>
            Tôi đã đọc kỹ và đồng ý với{" "}
            <strong className="text-client-primary">
              Điều khoản đặt tour, Chính sách giữ chỗ 15 phút &amp; Chính sách
              hoàn hủy
            </strong>{" "}
            của VN.TRAVEL. <span className="text-status-danger">*</span>
          </span>
        </label>
        {agreedTermsError && (
          <p
            role="alert"
            className="text-[12px] text-status-danger font-medium pl-7"
          >
            {agreedTermsError}
          </p>
        )}
      </div>

      {submitError && (
        <div
          role="alert"
          className="p-3.5 rounded-[8px] bg-status-danger-bg border border-status-danger-border text-status-danger text-[13px] font-medium"
        >
          {submitError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBackToStep2}
          className="px-5 h-[46px] rounded-[10px] border border-strong text-ink hover:border-client-primary hover:text-client-primary font-semibold text-[14px] inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <button
          type="submit"
          disabled={submitting || !hasCheckedItems}
          className="w-full sm:w-[300px] h-[48px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-50 text-white font-bold text-[15px] tracking-wide inline-flex items-center justify-center gap-2 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang giữ chỗ &amp; tạo đơn...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>Xác Nhận Đặt Tour</span>
            </>
          )}
        </button>
      </div>
    </>
  );
}
