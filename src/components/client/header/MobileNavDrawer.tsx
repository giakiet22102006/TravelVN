"use client";

import Link from "next/link";
import {
  Award,
  ChevronDown,
  ClipboardList,
  Coins,
  LogOut,
  User,
  Users,
  X,
} from "lucide-react";
import type { CategoryTreeItem, WebsiteInfoData } from "../ClientHeader";
import { BrandLogo } from "@/components/brand/BrandLogo";

interface MobileNavDrawerProps {
  open: boolean;
  pathname: string;
  websiteInfo: WebsiteInfoData;
  categoryTree: CategoryTreeItem[];
  openMobileCategory: string | null;
  currentUser: { fullName: string } | null;
  loyaltyPoints: number;
  tierBadge: { label: string; cls: string };
  wishlistCount: number;
  wishlistHydrated: boolean;
  totalItemCount: number;
  hydrated: boolean;
  onToggleCategory: (id: string | null) => void;
  onClose: () => void;
  onLogout: () => void;
}

export function MobileNavDrawer({
  open,
  pathname,
  websiteInfo,
  categoryTree,
  openMobileCategory,
  currentUser,
  loyaltyPoints,
  tierBadge,
  wishlistCount,
  wishlistHydrated,
  totalItemCount,
  hydrated,
  onToggleCategory,
  onClose,
  onLogout,
}: MobileNavDrawerProps) {
  if (!open) return null;

  const isNewsActive = pathname === "/news" || pathname.startsWith("/news/");

  return (
    <div className="fixed inset-0 z-50 lg:hidden flex">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu điều hướng"
        className="relative z-10 w-[290px] max-w-[85vw] bg-white h-full shadow-2xl flex flex-col overflow-y-auto"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle">
          <Link href="/" onClick={onClose} className="inline-flex items-center">
            <BrandLogo
              variant="light"
              size="sm"
              websiteName={websiteInfo.websiteName}
            />
          </Link>
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={onClose}
            className="w-11 h-11 -mr-2 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-1 flex-1 text-[15px] font-medium">
          <Link
            href="/"
            onClick={onClose}
            className={`block px-3 py-2.5 rounded-lg hover:bg-client-soft hover:text-client-primary transition-colors ${
              pathname === "/"
                ? "bg-client-soft text-client-primary font-semibold"
                : "text-ink"
            }`}
          >
            Trang Chủ
          </Link>

          {categoryTree.map((cat) => {
            const isOpen = openMobileCategory === cat.id;
            return (
              <div key={cat.id}>
                <div className="flex items-center justify-between rounded-lg hover:bg-client-soft transition-colors">
                  <Link
                    href={`/tours?category=${encodeURIComponent(cat.slug)}`}
                    onClick={onClose}
                    className="flex-1 px-3 py-2.5 text-ink hover:text-client-primary transition-colors"
                  >
                    {cat.name}
                  </Link>
                  {cat.children.length > 0 && (
                    <button
                      type="button"
                      aria-label={
                        isOpen
                          ? `Thu gọn danh mục ${cat.name}`
                          : `Mở rộng danh mục ${cat.name}`
                      }
                      aria-expanded={isOpen}
                      onClick={() => onToggleCategory(isOpen ? null : cat.id)}
                      className="p-2.5 text-ink-muted hover:text-client-primary transition-colors"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
                </div>
                {isOpen && cat.children.length > 0 && (
                  <div className="pl-5 space-y-1 mt-1 mb-2 border-l-2 border-client-border ml-3">
                    {cat.children.map((child) => (
                      <Link
                        key={child.id}
                        href={`/tours?category=${encodeURIComponent(child.slug)}`}
                        onClick={onClose}
                        className="block px-3 py-2 text-[14px] text-ink-muted hover:text-client-primary transition-colors"
                      >
                        {child.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <Link
            href="/tours"
            prefetch={false}
            onClick={onClose}
            className={`block px-3 py-2.5 rounded-lg hover:bg-client-soft hover:text-client-primary transition-colors ${
              pathname === "/tours"
                ? "bg-client-soft text-client-primary font-semibold"
                : "text-ink"
            }`}
          >
            Tất Cả Tour
          </Link>

          <Link
            href="/news"
            onClick={onClose}
            className={`block px-3 py-2.5 rounded-lg hover:bg-client-soft hover:text-client-primary transition-colors ${
              isNewsActive
                ? "text-client-primary font-semibold bg-client-soft"
                : "text-ink"
            }`}
          >
            Tin Tức
          </Link>

          <Link
            href="/orders/lookup"
            onClick={onClose}
            className={`block px-3 py-2.5 rounded-lg hover:bg-client-soft hover:text-client-primary transition-colors ${
              pathname === "/orders/lookup"
                ? "text-client-primary font-semibold bg-client-soft"
                : "text-ink"
            }`}
          >
            Tra Cứu Đơn
          </Link>

          <Link
            href="/contact"
            onClick={onClose}
            className={`block px-3 py-2.5 rounded-lg hover:bg-client-soft hover:text-client-primary transition-colors ${
              pathname === "/contact"
                ? "text-client-primary font-semibold bg-client-soft"
                : "text-ink"
            }`}
          >
            Liên Hệ
          </Link>

          <Link
            href="/account/wishlist"
            onClick={onClose}
            className="block px-3 py-2.5 rounded-lg text-ink hover:bg-client-soft hover:text-client-primary transition-colors tabular-nums"
          >
            Tour Yêu Thích ({wishlistHydrated ? wishlistCount : 0})
          </Link>

          <Link
            href="/checkout"
            onClick={onClose}
            className="block px-3 py-2.5 rounded-lg text-ink hover:bg-client-soft hover:text-client-primary transition-colors tabular-nums"
          >
            Chuyến Đi Đang Đặt ({hydrated ? totalItemCount : 0})
          </Link>

          <div className="pt-3 mt-3 border-t border-border-subtle space-y-1">
            {currentUser ? (
              <>
                <div className="px-3 py-2 space-y-1.5">
                  <p className="text-[13px] font-bold text-client-primary truncate">
                    {currentUser.fullName}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-semibold ${tierBadge.cls}`}
                    >
                      <Award className="w-3 h-3 shrink-0" />
                      <span>{tierBadge.label}</span>
                    </span>
                    <Link
                      href="/account"
                      onClick={onClose}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-client-soft border border-client-border text-client-primary font-bold tabular-nums"
                    >
                      <Coins className="w-3 h-3 shrink-0" />
                      <span>{loyaltyPoints.toLocaleString("vi-VN")} điểm</span>
                    </Link>
                  </div>
                </div>
                <Link
                  href="/account/orders"
                  onClick={onClose}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-ink hover:bg-client-soft hover:text-client-primary transition-colors"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>Đơn hàng của tôi</span>
                </Link>
                <Link
                  href="/account/travelers"
                  onClick={onClose}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-ink hover:bg-client-soft hover:text-client-primary transition-colors"
                >
                  <Users className="w-4 h-4" />
                  <span>Sổ hành khách</span>
                </Link>
                <Link
                  href="/account"
                  onClick={onClose}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-ink hover:bg-client-soft hover:text-client-primary transition-colors"
                >
                  <User className="w-4 h-4" />
                  <span>Tài khoản cá nhân</span>
                </Link>
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-status-danger hover:bg-status-danger-bg transition-colors text-left"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Đăng xuất</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={onClose}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-client-primary font-semibold hover:bg-client-soft transition-colors"
                >
                  <User className="w-4 h-4" />
                  <span>Đăng nhập</span>
                </Link>
                <Link
                  href="/register"
                  onClick={onClose}
                  className="block px-3 py-2.5 rounded-lg text-ink hover:bg-client-soft hover:text-client-primary transition-colors"
                >
                  Đăng ký tài khoản
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-border-subtle bg-surface-muted text-[12px] text-ink-muted space-y-1.5">
          <p className="font-semibold text-ink">Hỗ trợ khách hàng</p>
          <p className="tabular-nums">Hotline: {websiteInfo.phone}</p>
          <p>Email: {websiteInfo.email}</p>
        </div>
      </aside>
    </div>
  );
}
