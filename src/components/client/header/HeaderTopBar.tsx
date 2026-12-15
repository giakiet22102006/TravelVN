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
import { SafeAvatar } from "@/components/client/SafeAvatar";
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
  accountMenuOpen: boolean;
  accountMenuRef: React.RefObject<HTMLDivElement | null>;
  onToggleAccountMenu: () => void;
  onCloseAccountMenu: () => void;
  onLogout: () => void;
}

export function HeaderTopBar({
  websiteInfo,
  currentUser,
  loyaltyPoints,
  tierBadge,
  accountMenuOpen,
  accountMenuRef,
  onToggleAccountMenu,
  onCloseAccountMenu,
  onLogout,
}: HeaderTopBarProps) {
  return (
    <div className="bg-client-primary text-white text-[12px] py-1.5">
      <div className="max-w-[1184px] mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 leading-none tabular-nums">
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <span>{websiteInfo.phone || "1900 6868"}</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 leading-none">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>{websiteInfo.email || "contact@vn.travel.com"}</span>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 leading-none">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[300px] lg:max-w-[320px]">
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
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold leading-none tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Coins className="w-3.5 h-3.5 text-client-sun shrink-0" />
              <span>{loyaltyPoints.toLocaleString("vi-VN")} điểm</span>
            </Link>

            {/* Flex wrapper prevents inline-block descender baseline shift against sibling pills */}
            <div ref={accountMenuRef} className="relative flex items-center">
              <button
                type="button"
                onClick={onToggleAccountMenu}
                aria-expanded={accountMenuOpen}
                aria-label="Menu tài khoản khách hàng"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 sm:px-3 rounded-full bg-white/15 hover:bg-white/25 text-white font-medium leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <SafeAvatar
                  src={currentUser.avatar}
                  alt={currentUser.fullName}
                  targetWidth={120}
                  quality={85}
                  className="w-4 h-4 rounded-full object-cover shrink-0 ring-1 ring-white/30"
                  fallback={<UserCircle className="w-4 h-4 shrink-0" />}
                />
                <span className="max-w-[105px] sm:max-w-[150px] truncate">
                  Xin chào, {currentUser.fullName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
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
                        className={`inline-flex items-center gap-1 h-6 px-2 rounded-full border font-semibold leading-none ${tierBadge.cls}`}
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
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white/95 hover:text-white font-medium leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Đăng nhập</span>
            </Link>
            <Link
              href="/register"
              className="hidden sm:inline-flex items-center h-7 px-2 rounded-full text-white/90 hover:text-white font-medium leading-none hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              Đăng ký
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
