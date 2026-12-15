"use client";

import Link from "next/link";
import { LogOut, X } from "lucide-react";
import type { AdminNavItem } from "./navConfig";

interface AdminSidebarProps {
  sidebarOpen: boolean;
  primaryNav: AdminNavItem[];
  secondaryNav: AdminNavItem[];
  loggingOut: boolean;
  isActive: (href: string) => boolean;
  onCloseSidebar: () => void;
  onLogout: () => void;
}

export function AdminSidebar({
  sidebarOpen,
  primaryNav,
  secondaryNav,
  loggingOut,
  isActive,
  onCloseSidebar,
  onLogout,
}: AdminSidebarProps) {
  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/35 z-40 lg:hidden"
          onClick={onCloseSidebar}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 lg:top-[70px] left-0 z-50 lg:z-20 h-screen lg:h-[calc(100vh-70px)] w-[260px] lg:w-[240px] shrink-0 bg-white border-r border-[#E0E0E0] flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="lg:hidden h-[70px] px-4 border-b border-[#E0E0E0] flex items-center justify-between shrink-0">
          <span className="text-base font-extrabold text-[#202224]">
            Menu Quản Trị
          </span>
          <button
            type="button"
            onClick={onCloseSidebar}
            className="w-11 h-11 rounded-xl hover:bg-[#F5F6FA] text-[#202224] inline-flex items-center justify-center"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseSidebar}
                className={`relative flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#4880FF] text-white shadow-sm"
                    : "text-[#202224] hover:bg-[#F5F6FA]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="my-4 border-t border-[#E0E0E0]" />

          {secondaryNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseSidebar}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#4880FF] text-white shadow-sm"
                    : "text-[#202224] hover:bg-[#F5F6FA]"
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            disabled={loggingOut}
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-[#F93C65] hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" />
            <span>{loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}</span>
          </button>
        </nav>
      </aside>
    </>
  );
}
