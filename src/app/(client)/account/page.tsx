"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { UserCheck } from "lucide-react";
import { useClientMeta } from "@/components/client/ClientLayoutShell";
import { AccountSidebar } from "@/components/client/AccountSidebar";
import { computeMemberTier } from "@/lib/loyalty";
import { LoyaltyOverviewSection } from "@/components/client/account/profile/LoyaltyOverviewSection";
import { ProfileAndPasswordForms } from "@/components/client/account/profile/ProfileAndPasswordForms";
import type { LoyaltySummaryResponse } from "@/components/client/account/profile/types";

export default function CustomerAccountPage() {
  const { currentUser, setCurrentUser } = useClientMeta();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [avatar, setAvatar] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [loyaltyData, setLoyaltyData] = useState<LoyaltySummaryResponse | null>(
    null
  );
  const [loyaltyLoading, setLoyaltyLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentUserId = currentUser?.id ?? null;

  const fetchLoyalty = useCallback(async () => {
    if (!currentUserId) {
      setLoyaltyData(null);
      setLoyaltyLoading(false);
      return;
    }
    setLoyaltyLoading(true);
    try {
      const res = await fetch("/api/client/account/loyalty");
      if (!res.ok) return;
      const data = (await res.json()) as LoyaltySummaryResponse;
      setLoyaltyData(data);
    } catch {
      // Keep graceful fallback from currentUser
    } finally {
      setLoyaltyLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    void fetchLoyalty();
  }, [fetchLoyalty]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.fullName || "");
      setPhone(currentUser.phone || "");
      setAddress(currentUser.address || "");
      setAvatar(currentUser.avatar || "");
    }
  }, [currentUser]);

  async function handleCopyCoupon(code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard API fallback ignored if denied
    }
    setCopiedCode(code);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2000);
  }

  if (!currentUser) {
    return (
      <div className="max-w-[680px] mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-[16px] border border-subtle p-8 shadow-sm space-y-4">
          <UserCheck className="w-12 h-12 mx-auto text-client-primary" />
          <h1 className="text-[22px] font-bold text-ink">
            Vui lòng đăng nhập để quản lý tài khoản
          </h1>
          <p className="text-[14px] text-ink-muted">
            Đăng nhập bằng email hoặc tài khoản Google để cập nhật hồ sơ và theo
            dõi các tour bạn đã đặt.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/login?next=/account"
              className="px-6 py-2.5 rounded-[10px] bg-client-primary text-white font-semibold text-[14px] hover:bg-client-primary-hover transition-colors"
            >
              Đăng Nhập
            </Link>
            <Link
              href="/register"
              className="px-6 py-2.5 rounded-[10px] border border-strong text-ink font-semibold text-[14px] hover:border-client-primary hover:text-client-primary transition-colors"
            >
              Đăng Ký
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/client/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          avatar: avatar.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({
          type: "error",
          text: data.message || "Không thể cập nhật hồ sơ",
        });
        return;
      }
      setCurrentUser(data.user);
      setProfileMsg({
        type: "success",
        text: data.message || "Cập nhật hồ sơ thành công!",
      });
    } catch {
      setProfileMsg({
        type: "error",
        text: "Không thể kết nối máy chủ",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword.length < 6) {
      setPasswordMsg({
        type: "error",
        text: "Mật khẩu mới phải có ít nhất 6 ký tự.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({
        type: "error",
        text: "Mật khẩu xác nhận không khớp.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/client/account/change-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordMsg({
          type: "error",
          text: data.message || "Không thể cập nhật mật khẩu",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setCurrentUser((prev) => (prev ? { ...prev, hasPassword: true } : prev));
      setPasswordMsg({
        type: "success",
        text: data.message || "Cập nhật mật khẩu thành công!",
      });
    } catch {
      setPasswordMsg({
        type: "error",
        text: "Không thể kết nối máy chủ",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  const loyaltyPoints =
    loyaltyData?.loyaltyPoints ?? currentUser.loyaltyPoints ?? 0;
  const lifetimePoints =
    loyaltyData?.lifetimePoints ?? currentUser.lifetimePoints ?? 0;
  const tierInfo = loyaltyData?.tierInfo ?? computeMemberTier(lifetimePoints);

  return (
    <div className="max-w-[1120px] mx-auto px-4 py-8 sm:py-10">
      <h1 className="text-[24px] sm:text-[28px] font-bold text-ink mb-6">
        Tài Khoản Cá Nhân
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <AccountSidebar />
        </div>

        <div className="lg:col-span-8 space-y-6">
          <LoyaltyOverviewSection
            loyaltyPoints={loyaltyPoints}
            lifetimePoints={lifetimePoints}
            tierInfo={tierInfo}
            paidOrderCount={loyaltyData?.paidOrderCount ?? 0}
            coupons={loyaltyData?.coupons ?? []}
            transactions={loyaltyData?.transactions ?? []}
            loyaltyLoading={loyaltyLoading}
            copiedCode={copiedCode}
            onCopyCoupon={(code) => void handleCopyCoupon(code)}
          />

          <ProfileAndPasswordForms
            email={currentUser.email}
            provider={currentUser.provider}
            hasPassword={Boolean(currentUser.hasPassword)}
            fullName={fullName}
            phone={phone}
            address={address}
            avatar={avatar}
            savingProfile={savingProfile}
            profileMsg={profileMsg}
            onFullNameChange={setFullName}
            onPhoneChange={setPhone}
            onAddressChange={setAddress}
            onAvatarChange={setAvatar}
            onSaveProfile={handleSaveProfile}
            currentPassword={currentPassword}
            newPassword={newPassword}
            confirmPassword={confirmPassword}
            savingPassword={savingPassword}
            passwordMsg={passwordMsg}
            onCurrentPasswordChange={setCurrentPassword}
            onNewPasswordChange={setNewPassword}
            onConfirmPasswordChange={setConfirmPassword}
            onSavePassword={handleSavePassword}
          />
        </div>
      </div>
    </div>
  );
}
