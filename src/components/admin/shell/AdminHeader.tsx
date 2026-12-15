"use client";

import type { RefObject } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  KeyRound,
  LogOut,
  Mail,
  Menu,
  ShoppingBag,
  UserCircle,
  X,
} from "lucide-react";
import type { CurrentAdminInfo } from "../AdminShell";
import type { AdminNotificationsResponse } from "./navConfig";

interface AdminHeaderProps {
  admin: CurrentAdminInfo;
  sidebarOpen: boolean;
  notifOpen: boolean;
  profileOpen: boolean;
  loggingOut: boolean;
  notifications: AdminNotificationsResponse;
  notifRef: RefObject<HTMLDivElement | null>;
  profileRef: RefObject<HTMLDivElement | null>;
  onToggleSidebar: () => void;
  onToggleNotif: () => void;
  onCloseNotif: () => void;
  onToggleProfile: () => void;
  onCloseProfile: () => void;
  onLogout: () => void;
}

export function AdminHeader({
  admin,
  sidebarOpen,
  notifOpen,
  profileOpen,
  loggingOut,
  notifications,
  notifRef,
  profileRef,
  onToggleSidebar,
  onToggleNotif,
  onCloseNotif,
  onToggleProfile,
  onCloseProfile,
  onLogout,
}: AdminHeaderProps) {
  return (
    <header className="h-[70px] bg-white border-b border-[#E0E0E0] sticky top-0 z-30 flex items-center justify-between px-4 lg:px-7">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden w-11 h-11 rounded-xl hover:bg-[#F5F6FA] text-[#202224] inline-flex items-center justify-center"
          aria-label={sidebarOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={sidebarOpen}
        >
          {sidebarOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>

        <Link
          href="/admin/dashboard"
          className="text-2xl font-extrabold tracking-tight flex items-center"
        >
          <span className="text-[#4880FF]">VN.</span>
          <span className="text-[#202224]">TRAVEL</span>
        </Link>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={onToggleNotif}
            className="relative w-11 h-11 rounded-full hover:bg-[#F5F6FA] text-[#202224] inline-flex items-center justify-center transition-colors"
            title="Thông báo"
            aria-label="Thông báo"
            aria-expanded={notifOpen}
          >
            <Bell className="w-5 h-5" />
            {notifications.totalCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F93C65] text-white text-[10px] font-bold flex items-center justify-center">
                {notifications.totalCount > 99
                  ? "99+"
                  : notifications.totalCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 md:w-96 rounded-2xl bg-white border border-[#E0E0E0] shadow-xl overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-[#E0E0E0] flex items-center justify-between bg-[#FCFDFD]">
                <span className="text-sm font-bold text-[#202224]">
                  Thông báo cần xử lý
                </span>
                <span className="text-xs font-semibold text-[#4880FF]">
                  {(notifications.refundRequiredCount ?? 0) > 0 && (
                    <span className="text-[#EA0234] mr-1">
                      {notifications.refundRequiredCount} hoàn tiền •
                    </span>
                  )}
                  {notifications.pendingOrdersCount} đơn •{" "}
                  {notifications.newContactsCount} liên hệ
                </span>
              </div>

              {notifications.items.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-[#667479]">
                  Hiện không có đơn chờ duyệt hay liên hệ mới.
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-[#F0F0F0]">
                  {notifications.items.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={onCloseNotif}
                      className={`flex items-start gap-3 px-4 py-3 hover:bg-[#F5F6FA] transition-colors ${
                        item.type === "refund" ? "bg-red-50/50" : ""
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          item.type === "refund"
                            ? "bg-red-100 text-[#EA0234]"
                            : item.type === "order"
                              ? "bg-[#4880FF]/10 text-[#4880FF]"
                              : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        {item.type === "refund" ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : item.type === "order" ? (
                          <ShoppingBag className="w-4 h-4" />
                        ) : (
                          <Mail className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-bold truncate ${
                            item.type === "refund"
                              ? "text-[#B91C1C]"
                              : "text-[#202224]"
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="text-xs text-[#606060] truncate mt-0.5">
                          {item.description}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              <div className="px-4 py-2.5 border-t border-[#E0E0E0] bg-[#FCFDFD] flex items-center justify-between text-xs font-bold">
                <Link
                  href="/admin/orders"
                  onClick={onCloseNotif}
                  className="text-[#4880FF] hover:underline"
                >
                  Xem tất cả đơn hàng
                </Link>
                <Link
                  href="/admin/contacts"
                  onClick={onCloseNotif}
                  className="text-[#606060] hover:text-[#202224]"
                >
                  Liên hệ mới
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={onToggleProfile}
            aria-expanded={profileOpen}
            aria-label="Menu tài khoản quản trị"
            className="flex items-center gap-2.5 min-h-[44px] px-1.5 sm:px-2.5 py-1 rounded-xl hover:bg-[#F5F6FA] transition-colors text-left"
          >
            <div className="w-10 h-10 rounded-full overflow-hidden bg-[#4880FF]/15 flex items-center justify-center border border-[#E0E0E0] shrink-0">
              {admin.avatar ? (
                <img
                  src={admin.avatar}
                  alt={admin.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-bold text-sm text-[#4880FF]">
                  {admin.fullName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-sm font-bold text-[#202224]">
                {admin.fullName}
              </div>
              <div className="text-xs font-semibold text-[#565656]">
                {admin.roleName}
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-[#667479] hidden sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#E0E0E0] shadow-xl overflow-hidden z-40 py-1.5">
              <div className="px-4 py-2.5 border-b border-[#F0F0F0]">
                <div className="text-sm font-bold text-[#202224] truncate">
                  {admin.fullName}
                </div>
                <div className="text-xs text-[#606060] truncate">
                  {admin.email}
                </div>
              </div>

              <Link
                href="/admin/profile"
                onClick={onCloseProfile}
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#202224] hover:bg-[#F5F6FA]"
              >
                <UserCircle className="w-4 h-4 text-[#4880FF]" />
                <span>Thông tin cá nhân</span>
              </Link>

              <Link
                href="/admin/profile/change-password"
                onClick={onCloseProfile}
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#202224] hover:bg-[#F5F6FA]"
              >
                <KeyRound className="w-4 h-4 text-[#4880FF]" />
                <span>Đổi mật khẩu</span>
              </Link>

              <div className="my-1 border-t border-[#F0F0F0]" />

              <button
                type="button"
                disabled={loggingOut}
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#F93C65] hover:bg-red-50 text-left"
              >
                <LogOut className="w-4 h-4" />
                <span>{loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
