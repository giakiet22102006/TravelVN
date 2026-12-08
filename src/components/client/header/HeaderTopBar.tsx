"use client";

import React from "react";
import Link from "next/link";
import {
  Award,
  ChevronDown,
  ClipboardList,
  Coins,
  Heart,
  LogOut,
  Mail,
  MapPin,
  Phone,
  User,
  UserCircle,
  Users,
} from "lucide-react";
import { enhanceImageUrl } from "@/lib/image-quality";
import type { WebsiteInfoData } from "../ClientHeader";

interface HeaderUserInfo {
  fullName: string;
  email: string;
  avatar?: string | null;
}

interface HeaderTopBarProps {
  websiteInfo: WebsiteInfoData;
  currentUser: HeaderUserInfo | null;
  loyaltyPoints: number;
  tierBadge: { label: string; cls: string };
  avatarError: boolean;
  accountMenuOpen: boolean;
  accountMenuRef: React.RefObject<HTMLDivElement | null>;
  onAvatarError: () => void;
  onToggleAccountMenu: () => void;
  onCloseAccountMenu: () => void;
  onLogout: () => void;
}

export function HeaderTopBar({
  websiteInfo,
  currentUser,
  loyaltyPoints,
  tierBadge,
  avatarError,
  accountMenuOpen,
  accountMenuRef,
  onAvatarError,
  onToggleAccountMenu,
  onCloseAccountMenu,
  onLogout,
}: HeaderTopBarProps) {
  return (
    <div className="bg-client-primary text-white text-[12px] py-2">
      <div className="max-w-[1184px] mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span>{websiteInfo.phone || "1900 6868"}</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>{websiteInfo.email || "contact@vn.travel.com"}</span>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[320px]">
              {websiteInfo.address ||
                "285 Cách Mạng Tháng Tám, Quận 10, TP.HCM"}
            </span>
          </span>
        </div>

        {currentUser ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/account"
              aria-label={`Ví điểm thưởng: ${loyaltyPoints.toLocaleString("vi-VN")} điểm`}
              className="inline-flex items-center gap-1 bg-white/15 hover:bg-white/25 text-white px-2.5 py-1 rounded-full font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Coins className="w-3.5 h-3.5 text-client-sun shrink-0" />
              <span>{loyaltyPoints.toLocaleString("vi-VN")} điểm</span>
            </Link>

            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={onToggleAccountMenu}
                aria-expanded={accountMenuOpen}
                aria-label="Menu tài khoản khách hàng"
                className="inline-flex items-center gap-1.5 text-white hover:bg-white/20 bg-white/15 px-3 py-1 rounded-full font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {currentUser.avatar && !avatarError ? (
                  <img
                    src={enhanceImageUrl(currentUser.avatar, 120, 85)}
                    alt={currentUser.fullName}
                    onError={onAvatarError}
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <UserCircle className="w-4 h-4 shrink-0" />
                )}
                <span className="max-w-[105px] sm:max-w-[150px] truncate">
                  Xin chào, {currentUser.fullName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    accountMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-[240px] bg-white text-ink rounded-[12px] shadow-[0_14px_34px_rgba(22,34,41,0.14)] border border-border-subtle py-1.5 z-50">
                  <div className="px-4 py-2.5 border-b border-border-subtle">
                    <p className="text-[13px] font-bold truncate">
                      {currentUser.fullName}
                    </p>
                    <p className="text-[11px] text-ink-muted truncate">
                      {currentUser.email}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-semibold ${tierBadge.cls}`}
                      >
                        <Award className="w-3 h-3 shrink-0" />
                        <span>{tierBadge.label}</span>
                      </span>
                      <span className="font-bold text-client-primary tabular-nums">
                        {loyaltyPoints.toLocaleString("vi-VN")} điểm
                      </span>
                    </div>
                  </div>
                  <Link
                    href="/account/orders"
                    onClick={onCloseAccountMenu}
                    className="flex items-center gap-2 px-4 py-2.5 text-[13px] hover:bg-client-soft hover:text-client-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
                  >
                    <ClipboardList className="w-4 h-4" />
                    <span>Đơn hàng của tôi</span>
                  </Link>
                  <Link
                    href="/account/travelers"
                    onClick={onCloseAccountMenu}
                    className="flex items-center gap-2 px-4 py-2.5 text-[13px] hover:bg-client-soft hover:text-client-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
                  >
                    <Users className="w-4 h-4" />
                    <span>Sổ hành khách</span>
                  </Link>
                  <Link
                    href="/account/wishlist"
                    onClick={onCloseAccountMenu}
                    className="flex items-center gap-2 px-4 py-2.5 text-[13px] hover:bg-client-soft hover:text-client-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
                  >
                    <Heart className="w-4 h-4" />
                    <span>Tour yêu thích</span>
                  </Link>
                  <Link
                    href="/account"
                    onClick={onCloseAccountMenu}
                    className="flex items-center gap-2 px-4 py-2.5 text-[13px] hover:bg-client-soft hover:text-client-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
                  >
                    <User className="w-4 h-4" />
                    <span>Tài khoản cá nhân</span>
                  </Link>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-[13px] text-status-danger hover:bg-status-danger-bg border-t border-border-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-status-danger/40"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-white/95 hover:text-white font-medium bg-white/15 hover:bg-white/25 px-3 py-0.5 rounded-full transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              <span>Đăng nhập</span>
            </Link>
            <Link
              href="/register"
              className="hidden sm:inline-flex items-center text-white/90 hover:text-white font-medium hover:underline px-1.5 py-0.5 transition-colors"
            >
              Đăng ký
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
