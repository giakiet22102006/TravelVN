"use client";

import React from "react";
import { CheckCircle2, KeyRound, Loader2, Save } from "lucide-react";
import { ClientAvatarUploader } from "./ClientAvatarUploader";

interface FeedbackMessage {
  type: "success" | "error";
  text: string;
}

interface ProfileAndPasswordFormsProps {
  email: string;
  provider: string;
  hasPassword: boolean;
  fullName: string;
  phone: string;
  address: string;
  avatar: string;
  savingProfile: boolean;
  profileMsg: FeedbackMessage | null;
  onFullNameChange: (val: string) => void;
  onPhoneChange: (val: string) => void;
  onAddressChange: (val: string) => void;
  onAvatarChange: (val: string) => void;
  onSaveProfile: (e: React.FormEvent) => void;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  savingPassword: boolean;
  passwordMsg: FeedbackMessage | null;
  onCurrentPasswordChange: (val: string) => void;
  onNewPasswordChange: (val: string) => void;
  onConfirmPasswordChange: (val: string) => void;
  onSavePassword: (e: React.FormEvent) => void;
}

export function ProfileAndPasswordForms({
  email,
  provider,
  hasPassword,
  fullName,
  phone,
  address,
  avatar,
  savingProfile,
  profileMsg,
  onFullNameChange,
  onPhoneChange,
  onAddressChange,
  onAvatarChange,
  onSaveProfile,
  currentPassword,
  newPassword,
  confirmPassword,
  savingPassword,
  passwordMsg,
  onCurrentPasswordChange,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onSavePassword,
}: ProfileAndPasswordFormsProps) {
  return (
    <>
      {/* Profile Card */}
      <form
        onSubmit={onSaveProfile}
        className="bg-white rounded-[16px] border border-subtle p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-subtle">
          <h2 className="text-[18px] font-bold text-ink">Thông tin cá nhân</h2>
          <span className="text-[12px] px-2.5 py-1 rounded-full bg-client-soft border border-client-border text-client-primary font-semibold">
            Đăng nhập: {provider}
          </span>
        </div>

        {profileMsg && (
          <div
            role="alert"
            className={`p-3 rounded-[10px] text-[13px] font-medium flex items-center gap-2 ${
              profileMsg.type === "success"
                ? "bg-status-success-bg text-status-success border border-status-success-border"
                : "bg-status-danger-bg text-status-danger border border-status-danger-border"
            }`}
          >
            {profileMsg.type === "success" && (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{profileMsg.text}</span>
          </div>
        )}

        <ClientAvatarUploader value={avatar} onChange={onAvatarChange} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="account-fullName"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Họ và tên <span className="text-status-danger">*</span>
            </label>
            <input
              id="account-fullName"
              type="text"
              required
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>

          <div>
            <label
              htmlFor="account-email"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Email
            </label>
            <input
              id="account-email"
              type="email"
              disabled
              value={email}
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-subtle bg-surface-muted text-ink-muted text-[14px]"
            />
          </div>

          <div>
            <label
              htmlFor="account-phone"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Số điện thoại
            </label>
            <input
              id="account-phone"
              type="tel"
              value={phone}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="Ví dụ: 0912345678"
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink tabular-nums placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>

          <div>
            <label
              htmlFor="account-address"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Địa chỉ
            </label>
            <input
              id="account-address"
              type="text"
              value={address}
              onChange={(e) => onAddressChange(e.target.value)}
              placeholder="Địa chỉ liên hệ..."
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="px-6 h-[42px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white text-[14px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 disabled:opacity-60"
        >
          {savingProfile ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>Lưu thay đổi</span>
        </button>
      </form>

      {/* Password Card */}
      <form
        onSubmit={onSavePassword}
        className="bg-white rounded-[16px] border border-subtle p-6 shadow-sm space-y-4"
      >
        <h2 className="text-[18px] font-bold text-ink flex items-center gap-2 pb-3 border-b border-subtle">
          <KeyRound className="w-5 h-5 text-client-primary" />
          <span>
            {hasPassword
              ? "Đổi mật khẩu đăng nhập"
              : "Thiết lập mật khẩu bổ sung"}
          </span>
        </h2>

        {passwordMsg && (
          <div
            role="alert"
            className={`p-3 rounded-[10px] text-[13px] font-medium ${
              passwordMsg.type === "success"
                ? "bg-status-success-bg text-status-success border border-status-success-border"
                : "bg-status-danger-bg text-status-danger border border-status-danger-border"
            }`}
          >
            {passwordMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {hasPassword && (
            <div className="sm:col-span-2">
              <label
                htmlFor="account-current-password"
                className="block text-[13px] font-semibold text-ink mb-1.5"
              >
                Mật khẩu hiện tại
              </label>
              <input
                id="account-current-password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => onCurrentPasswordChange(e.target.value)}
                placeholder="••••••••"
                className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="account-new-password"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Mật khẩu mới
            </label>
            <input
              id="account-new-password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => onNewPasswordChange(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>

          <div>
            <label
              htmlFor="account-confirm-password"
              className="block text-[13px] font-semibold text-ink mb-1.5"
            >
              Xác nhận mật khẩu mới
            </label>
            <input
              id="account-confirm-password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => onConfirmPasswordChange(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className="w-full h-[42px] px-3.5 rounded-[8px] border border-strong text-[14px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPassword}
          className="px-6 h-[42px] rounded-[10px] border border-client-primary text-client-primary hover:bg-client-primary hover:text-white text-[14px] font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 disabled:opacity-60"
        >
          {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{hasPassword ? "Cập nhật mật khẩu" : "Đặt mật khẩu"}</span>
        </button>
      </form>
    </>
  );
}
