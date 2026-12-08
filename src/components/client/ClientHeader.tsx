"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Menu, ShoppingCart } from "lucide-react";
import { useCart } from "./CartContext";
import { useWishlist } from "./WishlistContext";
import { useClientMeta } from "./ClientLayoutShell";
import { computeMemberTier } from "@/lib/loyalty";
import type { MemberTier } from "@/types/ota";
import { HeaderTopBar } from "./header/HeaderTopBar";
import { DesktopNav } from "./header/DesktopNav";
import { MobileNavDrawer } from "./header/MobileNavDrawer";

export interface CategoryTreeItem {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  avatar: string | null;
  position: number;
  description: string | null;
  children: CategoryTreeItem[];
}

export interface WebsiteInfoData {
  id: string;
  websiteName: string;
  phone: string;
  email: string;
  address: string;
  logo: string | null;
  favicon: string | null;
}

interface ClientHeaderProps {
  categoryTree: CategoryTreeItem[];
  websiteInfo: WebsiteInfoData;
}

const HEADER_TIER_BADGES: Record<MemberTier, { label: string; cls: string }> = {
  GOLD: {
    label: "Hạng Vàng",
    cls: "bg-client-sun/25 border-client-sun text-ink",
  },
  SILVER: {
    label: "Hạng Bạc",
    cls: "bg-client-soft border-client-border text-client-primary",
  },
  BRONZE: {
    label: "Hạng Đồng",
    cls: "bg-surface-muted border-strong text-ink-muted",
  },
};

export function ClientHeader({
  categoryTree,
  websiteInfo,
}: ClientHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { totalItemCount, hydrated } = useCart();
  const { count: wishlistCount, hydrated: wishlistHydrated } = useWishlist();
  const { currentUser, logoutUser } = useClientMeta();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMobileCategory, setOpenMobileCategory] = useState<string | null>(
    null
  );
  const [openDesktopCategory, setOpenDesktopCategory] = useState<string | null>(
    null
  );
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  const loyaltyPoints = currentUser?.loyaltyPoints ?? 0;
  const lifetimePoints = currentUser?.lifetimePoints ?? 0;
  const computedTier = computeMemberTier(lifetimePoints);
  const memberTier: MemberTier = currentUser?.memberTier ?? computedTier.tier;
  const tierBadge = HEADER_TIER_BADGES[memberTier];

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.avatar]);

  useEffect(() => {
    setLogoError(false);
  }, [websiteInfo.logo]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
      if (desktopNavRef.current && !desktopNavRef.current.contains(target)) {
        setOpenDesktopCategory(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAccountMenuOpen(false);
      setOpenDesktopCategory(null);
      if (
        document.activeElement instanceof HTMLElement &&
        desktopNavRef.current?.contains(document.activeElement)
      ) {
        document.activeElement.blur();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    await logoutUser();
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 w-full font-lexend-deca">
      <HeaderTopBar
        websiteInfo={websiteInfo}
        currentUser={currentUser}
        loyaltyPoints={loyaltyPoints}
        tierBadge={tierBadge}
        avatarError={avatarError}
        accountMenuOpen={accountMenuOpen}
        accountMenuRef={accountMenuRef}
        onAvatarError={() => setAvatarError(true)}
        onToggleAccountMenu={() => setAccountMenuOpen((v) => !v)}
        onCloseAccountMenu={() => setAccountMenuOpen(false)}
        onLogout={() => void handleLogout()}
      />

      {/* Main Navigation Bar */}
      <div className="bg-white border-b border-border-subtle shadow-[0_2px_10px_rgba(22,34,41,0.04)]">
        <div className="max-w-[1184px] mx-auto px-4 h-[68px] flex items-center justify-between gap-4">
          <button
            type="button"
            aria-label="Mở menu điều hướng"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden w-11 h-11 -ml-2 rounded-lg flex items-center justify-center text-ink hover:text-client-primary hover:bg-client-soft transition-colors"
          >
            <Menu className="w-6 h-6" />
          </button>

          <Link href="/" className="flex items-center gap-2 shrink-0">
            {websiteInfo.logo && !logoError ? (
              <img
                src={websiteInfo.logo}
                alt={websiteInfo.websiteName || "VN.TRAVEL"}
                onError={() => setLogoError(true)}
                className="h-9 w-auto object-contain"
              />
            ) : (
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-lg bg-client-primary text-white font-extrabold text-[14px] tracking-tight flex items-center justify-center shadow-sm">
                  VN
                </div>
                <span className="text-[22px] sm:text-[24px] font-extrabold tracking-tight text-client-primary">
                  {websiteInfo.websiteName || "VN.TRAVEL"}
                </span>
              </div>
            )}
          </Link>

          <DesktopNav
            pathname={pathname}
            categoryTree={categoryTree}
            openDesktopCategory={openDesktopCategory}
            desktopNavRef={desktopNavRef}
            onSelectCategory={setOpenDesktopCategory}
          />

          <div className="flex items-center gap-1 shrink-0">
            <Link
              href="/account/wishlist"
              aria-label="Tour yêu thích"
              className="relative inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[44px] rounded-[10px] hover:bg-client-soft text-client-primary transition-colors shrink-0"
            >
              <Heart className="w-5 h-5" />
              <span
                aria-hidden={!(wishlistHydrated && wishlistCount > 0)}
                className={`inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full bg-client-primary text-white text-[11px] font-bold tabular-nums transition-opacity duration-150 ${
                  wishlistHydrated && wishlistCount > 0
                    ? "opacity-100 visible"
                    : "opacity-0 invisible pointer-events-none"
                }`}
              >
                {wishlistHydrated ? wishlistCount : 0}
              </span>
            </Link>

            <Link
              href="/checkout"
              aria-label="Chuyến đi đang đặt"
              className="relative inline-flex items-center gap-2 px-2.5 sm:px-3 py-2 min-h-[44px] rounded-[10px] hover:bg-client-soft text-client-primary transition-colors shrink-0"
            >
              <ShoppingCart className="w-6 h-6" />
              <span
                aria-hidden={!hydrated}
                className={`inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full bg-client-accent text-white text-[11px] font-bold tabular-nums transition-opacity duration-150 ${
                  hydrated
                    ? "opacity-100 visible"
                    : "opacity-0 invisible pointer-events-none"
                }`}
              >
                {hydrated ? totalItemCount : 0}
              </span>
            </Link>
          </div>
        </div>
      </div>

      <MobileNavDrawer
        open={mobileMenuOpen}
        pathname={pathname}
        websiteInfo={websiteInfo}
        categoryTree={categoryTree}
        openMobileCategory={openMobileCategory}
        currentUser={currentUser}
        loyaltyPoints={loyaltyPoints}
        tierBadge={tierBadge}
        wishlistCount={wishlistCount}
        wishlistHydrated={wishlistHydrated}
        totalItemCount={totalItemCount}
        hydrated={hydrated}
        onToggleCategory={setOpenMobileCategory}
        onClose={() => setMobileMenuOpen(false)}
        onLogout={() => void handleLogout()}
      />
    </header>
  );
}
