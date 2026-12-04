"use client";

import React from "react";
import { UserCheck } from "lucide-react";
import type { CheckoutFieldErrors } from "./types";

interface CustomerInfoFormProps {
  fullName: string;
  onFullNameChange: (value: string) => void;
  phone: string;
  onPhoneChange: (value: string) => void;
  email: string;
  onEmailChange: (value: string) => void;
  note: string;
  onNoteChange: (value: string) => void;
  fieldErrors: CheckoutFieldErrors;
  onClearFieldError: (field: keyof CheckoutFieldErrors) => void;
  fullNameInputRef: React.RefObject<HTMLInputElement | null>;
  phoneInputRef: React.RefObject<HTMLInputElement | null>;
  emailInputRef: React.RefObject<HTMLInputElement | null>;
}

export function CustomerInfoForm({
  fullName,
  onFullNameChange,
  phone,
  onPhoneChange,
  email,
  onEmailChange,
  note,
  onNoteChange,
  fieldErrors,
  onClearFieldError,
  fullNameInputRef,
  phoneInputRef,
  emailInputRef,
}: CustomerInfoFormProps) {
  return (
    <div>
      <h2 className="text-[16px] font-bold text-ink mb-3.5 flex items-center gap-2">
        <UserCheck className="w-5 h-5 text-client-primary" />
        <span>Thông tin người đặt / Liên hệ chính</span>
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="checkout-fullName"
            className="block text-[13px] font-medium text-ink mb-1.5"
          >
            Họ và tên <span className="text-status-danger">*</span>
          </label>
          <input
            ref={fullNameInputRef}
            id="checkout-fullName"
            type="text"
            required
            maxLength={100}
            value={fullName}
            onChange={(e) => {
              onFullNameChange(e.target.value);
              onClearFieldError("fullName");
            }}
            placeholder="Ví dụ: Nguyễn Minh An"
            aria-invalid={Boolean(fieldErrors.fullName)}
            className={`scroll-mt-32 w-full h-[44px] px-3.5 rounded-[8px] border text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
              fieldErrors.fullName
                ? "border-status-danger bg-status-danger-bg/40"
                : "border-strong"
            }`}
          />
          {fieldErrors.fullName && (
            <p
              role="alert"
              className="mt-1.5 text-[12px] text-status-danger font-medium"
            >
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="checkout-phone"
            className="block text-[13px] font-medium text-ink mb-1.5"
          >
            Số điện thoại <span className="text-status-danger">*</span>
          </label>
          <input
            ref={phoneInputRef}
            id="checkout-phone"
            type="tel"
            required
            maxLength={15}
            value={phone}
            onChange={(e) => {
              onPhoneChange(e.target.value);
              onClearFieldError("phone");
            }}
            placeholder="Ví dụ: 0912345678"
            aria-invalid={Boolean(fieldErrors.phone)}
            className={`scroll-mt-32 w-full h-[44px] px-3.5 rounded-[8px] border text-[14px] text-ink tabular-nums placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
              fieldErrors.phone
                ? "border-status-danger bg-status-danger-bg/40"
                : "border-strong"
            }`}
          />
          {fieldErrors.phone && (
            <p
              role="alert"
              className="mt-1.5 text-[12px] text-status-danger font-medium"
            >
              {fieldErrors.phone}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="checkout-email"
            className="block text-[13px] font-medium text-ink mb-1.5"
          >
            Email nhận e-Voucher <span className="text-status-danger">*</span>
          </label>
          <input
            ref={emailInputRef}
            id="checkout-email"
            type="email"
            required
            value={email}
            onChange={(e) => {
              onEmailChange(e.target.value);
              onClearFieldError("email");
            }}
            placeholder="Ví dụ: an.nguyen@gmail.com"
            aria-invalid={Boolean(fieldErrors.email)}
            className={`scroll-mt-32 w-full h-[44px] px-3.5 rounded-[8px] border text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
              fieldErrors.email
                ? "border-status-danger bg-status-danger-bg/40"
                : "border-strong"
            }`}
          />
          {fieldErrors.email && (
            <p
              role="alert"
              className="mt-1.5 text-[12px] text-status-danger font-medium"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="checkout-note"
            className="block text-[13px] font-medium text-ink mb-1.5"
          >
            Ghi chú thêm
          </label>
          <textarea
            id="checkout-note"
            rows={2}
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder="Yêu cầu đặc biệt (phòng view biển, ăn chay, xuất hóa đơn VAT...)"
            className="w-full p-3.5 rounded-[8px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
          />
        </div>
      </div>
    </div>
  );
}
