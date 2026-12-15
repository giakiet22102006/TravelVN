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
import { BrandLogo } from "@/components/brand/BrandLogo";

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

function formatBadgeCount(value: number): string {
  return value > 99 ? "99+" : String(value);
}

function HeaderBrandLink({ websiteInfo }: { websiteInfo: WebsiteInfoData }) {
  const customLogoUrl = websiteInfo.logo?.trim() || "";
  const [logoError, setLogoError] = useState(false);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setLogoError(false);
  }, [customLogoUrl]);

  // Catch custom brand logos that failed during SSR before React attached `onError`
  useEffect(() => {
    if (!customLogoUrl || logoError) return;
    const img = logoImgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setLogoError(true);
    }
  }, [customLogoUrl, logoError]);

  return (
    <Link
      href="/"
      aria-label={`${websiteInfo.websiteName || "VN.TRAVEL"} — Trang chủ`}
      className="flex items-center justify-center lg:justify-start gap-2 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
    >
      {customLogoUrl && !logoError ? (
        <img
          ref={logoImgRef}
          src={customLogoUrl}
          alt={websiteInfo.websiteName || "VN.TRAVEL"}
          referrerPolicy="no-referrer"
          onError={() => setLogoError(true)}
          className="h-9 w-auto object-contain"
        />
      ) : (
        <>
          <BrandLogo
            variant="light"
            size="sm"
            websiteName={websiteInfo.websiteName}
            className="sm:hidden"
          />
          <BrandLogo
            variant="light"
            size="md"
            websiteName={websiteInfo.websiteName}
            className="hidden sm:inline-flex"
          />
        </>
      )}
    </Link>
  );
}

function HeaderActionIcons({
  wishlistCount,
  wishlistHydrated,
  totalItemCount,
  hydrated,
}: {
  wishlistCount: number;
  wishlistHydrated: boolean;
  totalItemCount: number;
  hydrated: boolean;
}) {
  const showWishlistBadge = wishlistHydrated && wishlistCount > 0;
  const cartLabelCount = hydrated ? totalItemCount : 0;

  return (
    <div className="flex items-center justify-end gap-1.5 shrink-0">
      <Link
        href="/account/wishlist"
        aria-label={`Tour yêu thích${showWishlistBadge ? ` (${wishlistCount})` : ""}`}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-[10px] hover:bg-client-soft text-client-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
      >
        <Heart className="w-5 h-5" />
        {showWishlistBadge && (
          <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-client-primary text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums ring-2 ring-white">
            {formatBadgeCount(wishlistCount)}
          </span>
        )}
      </Link>

      <Link
        href="/checkout"
        aria-label={`Chuyến đi đang đặt (${cartLabelCount})`}
        className="relative inline-flex items-center justify-center w-10 h-10 rounded-[10px] hover:bg-client-soft text-client-primary transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
      >
        <ShoppingCart className="w-5 h-5" />
        <span
          aria-hidden={!hydrated}
          className={`absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-client-accent text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums ring-2 ring-white transition-opacity duration-150 ${
            hydrated
              ? "opacity-100 visible"
              : "opacity-0 invisible pointer-events-none"
          }`}
        >
          {formatBadgeCount(cartLabelCount)}
        </span>
      </Link>
    </div>
  );
}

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
  const [toursMenuOpen, setToursMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  const loyaltyPoints = currentUser?.loyaltyPoints ?? 0;
  const lifetimePoints = currentUser?.lifetimePoints ?? 0;
  const computedTier = computeMemberTier(lifetimePoints);
  const memberTier: MemberTier = currentUser?.memberTier ?? computedTier.tier;
  const tierBadge = HEADER_TIER_BADGES[memberTier];

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
      if (desktopNavRef.current && !desktopNavRef.current.contains(target)) {
        setToursMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAccountMenuOpen(false);
      setToursMenuOpen(false);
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
    <header className="sticky top-0 z-50 w-full font-lexend-deca">
      <HeaderTopBar
        websiteInfo={websiteInfo}
        currentUser={currentUser}
        loyaltyPoints={loyaltyPoints}
        tierBadge={tierBadge}
        accountMenuOpen={accountMenuOpen}
        accountMenuRef={accountMenuRef}
        onToggleAccountMenu={() => setAccountMenuOpen((v) => !v)}
        onCloseAccountMenu={() => setAccountMenuOpen(false)}
        onLogout={() => void handleLogout()}
      />

      {/* Main Navigation Bar */}
      <div className="bg-white border-b border-border-subtle shadow-[0_2px_10px_rgba(22,34,41,0.04)]">
        <div className="max-w-[1184px] mx-auto px-4 h-[68px] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:flex items-center lg:justify-between gap-2 sm:gap-3 lg:gap-6">
          <div className="flex items-center justify-start lg:hidden">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
              className="w-10 h-10 -ml-1.5 rounded-lg flex items-center justify-center text-ink hover:text-client-primary hover:bg-client-soft transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>

          <HeaderBrandLink websiteInfo={websiteInfo} />

          <DesktopNav
            pathname={pathname}
            categoryTree={categoryTree}
            toursMenuOpen={toursMenuOpen}
            desktopNavRef={desktopNavRef}
            onToggleToursMenu={setToursMenuOpen}
          />

          <HeaderActionIcons
            wishlistCount={wishlistCount}
            wishlistHydrated={wishlistHydrated}
            totalItemCount={totalItemCount}
            hydrated={hydrated}
          />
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
