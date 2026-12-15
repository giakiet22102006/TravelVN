"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Compass } from "lucide-react";
import type { CategoryTreeItem } from "../ClientHeader";

interface DesktopNavProps {
  pathname: string;
  categoryTree: CategoryTreeItem[];
  toursMenuOpen: boolean;
  desktopNavRef: React.RefObject<HTMLElement | null>;
  onToggleToursMenu: (open: boolean) => void;
}

export function DesktopNav({
  pathname,
  categoryTree,
  toursMenuOpen,
  desktopNavRef,
  onToggleToursMenu,
}: DesktopNavProps) {
  const isToursActive = pathname === "/tours" || pathname.startsWith("/tours/");
  const isNewsActive = pathname === "/news" || pathname.startsWith("/news/");
  const isLookupActive = pathname === "/orders/lookup";
  const isContactActive = pathname === "/contact";

  const hasCategories = categoryTree.length > 0;
  const multiColumn = categoryTree.length >= 2;

  return (
    <nav
      ref={desktopNavRef}
      aria-label="Điều hướng chính"
      className="hidden lg:flex items-center gap-6 xl:gap-8 text-[14.5px] xl:text-[15px] font-medium text-ink whitespace-nowrap"
    >
      {hasCategories ? (
        <div className="relative group flex items-center">
          <button
            type="button"
            aria-haspopup="true"
            aria-expanded={toursMenuOpen}
            onClick={() => onToggleToursMenu(!toursMenuOpen)}
            className={`inline-flex items-center gap-1.5 h-10 px-2.5 rounded-lg transition-colors hover:text-client-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
              isToursActive || toursMenuOpen
                ? "text-client-primary font-semibold"
                : "text-ink"
            }`}
          >
            <span>Khám Phá Tour</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                toursMenuOpen
                  ? "rotate-180"
                  : "group-hover:rotate-180 group-focus-within:rotate-180"
              }`}
            />
          </button>

          {/* 2-Column Mega-Menu driven dynamically by categoryTree */}
          <div
            className={`transition-opacity duration-150 absolute left-0 top-full pt-2 z-50 ${
              multiColumn ? "w-[480px]" : "w-[260px]"
            } ${
              toursMenuOpen
                ? "visible opacity-100 pointer-events-auto"
                : "invisible opacity-0 pointer-events-none group-hover:visible group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100 group-focus-within:pointer-events-auto"
            }`}
          >
            <div className="bg-white rounded-[14px] shadow-[0_18px_40px_rgba(22,34,41,0.14)] border border-border-subtle overflow-hidden">
              <div
                className={`p-5 grid gap-6 ${
                  multiColumn ? "grid-cols-2" : "grid-cols-1"
                }`}
              >
                {categoryTree.map((cat) => (
                  <div key={cat.id} className="min-w-0">
                    <Link
                      href={`/tours?category=${encodeURIComponent(cat.slug)}`}
                      onClick={() => onToggleToursMenu(false)}
                      className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-client-primary hover:underline pb-2 mb-2 border-b border-border-subtle w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 rounded"
                    >
                      <span className="truncate">{cat.name}</span>
                    </Link>

                    {cat.children.length > 0 ? (
                      <ul className="space-y-0.5">
                        {cat.children.map((child) => (
                          <li key={child.id}>
                            <Link
                              href={`/tours?category=${encodeURIComponent(child.slug)}`}
                              onClick={() => onToggleToursMenu(false)}
                              className="block px-2.5 py-2 -mx-2.5 rounded-lg text-[13.5px] font-medium text-ink hover:bg-client-soft hover:text-client-primary focus-visible:bg-client-soft focus-visible:text-client-primary focus-visible:outline-none transition-colors truncate"
                            >
                              {child.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Link
                        href={`/tours?category=${encodeURIComponent(cat.slug)}`}
                        onClick={() => onToggleToursMenu(false)}
                        className="block px-2.5 py-2 -mx-2.5 rounded-lg text-[13.5px] font-medium text-ink-muted hover:bg-client-soft hover:text-client-primary transition-colors"
                      >
                        Xem tất cả {cat.name.toLowerCase()}
                      </Link>
                    )}
                  </div>
                ))}
              </div>

              <div className="px-5 py-3 bg-surface-muted/70 border-t border-border-subtle flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-muted">
                  <Compass className="w-3.5 h-3.5 text-client-primary shrink-0" />
                  <span>Hành trình khởi hành liên tục</span>
                </span>
                <Link
                  href="/tours"
                  prefetch={false}
                  onClick={() => onToggleToursMenu(false)}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-client-primary hover:text-client-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 rounded"
                >
                  <span>Xem tất cả tour</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <Link
          href="/tours"
          prefetch={false}
          className={`inline-flex items-center h-10 px-2.5 rounded-lg transition-colors hover:text-client-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
            isToursActive ? "text-client-primary font-semibold" : "text-ink"
          }`}
        >
          Khám Phá Tour
        </Link>
      )}

      <Link
        href="/news"
        className={`inline-flex items-center h-10 px-2.5 rounded-lg transition-colors hover:text-client-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
          isNewsActive ? "text-client-primary font-semibold" : "text-ink"
        }`}
      >
        Tin Tức
      </Link>

      <Link
        href="/orders/lookup"
        className={`inline-flex items-center h-10 px-2.5 rounded-lg transition-colors hover:text-client-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
          isLookupActive ? "text-client-primary font-semibold" : "text-ink"
        }`}
      >
        Tra Cứu Đơn
      </Link>

      <Link
        href="/contact"
        className={`inline-flex items-center h-10 px-2.5 rounded-lg transition-colors hover:text-client-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 ${
          isContactActive ? "text-client-primary font-semibold" : "text-ink"
        }`}
      >
        Liên Hệ
      </Link>
    </nav>
  );
}
