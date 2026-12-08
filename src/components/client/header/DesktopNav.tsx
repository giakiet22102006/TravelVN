"use client";

import React from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { CategoryTreeItem } from "../ClientHeader";

interface DesktopNavProps {
  pathname: string;
  categoryTree: CategoryTreeItem[];
  openDesktopCategory: string | null;
  desktopNavRef: React.RefObject<HTMLElement | null>;
  onSelectCategory: (id: string | null) => void;
}

export function DesktopNav({
  pathname,
  categoryTree,
  openDesktopCategory,
  desktopNavRef,
  onSelectCategory,
}: DesktopNavProps) {
  const isNewsActive = pathname === "/news" || pathname.startsWith("/news/");

  return (
    <nav
      ref={desktopNavRef}
      className="hidden lg:flex items-center gap-4 xl:gap-6 text-[14px] xl:text-[15px] font-medium text-ink whitespace-nowrap"
    >
      <Link
        href="/"
        className={`py-2 transition-colors hover:text-client-primary ${
          pathname === "/" ? "text-client-primary font-semibold" : ""
        }`}
      >
        Trang Chủ
      </Link>

      {categoryTree.map((cat) => {
        const isCatOpen = openDesktopCategory === cat.id;
        return (
          <div
            key={cat.id}
            className="relative group py-2 flex items-center gap-0.5"
          >
            <Link
              href={`/tours?category=${encodeURIComponent(cat.slug)}`}
              onClick={() => onSelectCategory(null)}
              className="inline-flex items-center text-ink hover:text-client-primary transition-colors"
            >
              <span>{cat.name}</span>
            </Link>
            {cat.children.length > 0 && (
              <button
                type="button"
                aria-label={`Danh mục con ${cat.name}`}
                aria-expanded={isCatOpen}
                onClick={() => onSelectCategory(isCatOpen ? null : cat.id)}
                className="p-1 rounded text-ink hover:text-client-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    isCatOpen
                      ? "rotate-180"
                      : "group-hover:rotate-180 group-focus-within:rotate-180"
                  }`}
                />
              </button>
            )}

            {cat.children.length > 0 && (
              <div
                className={`transition-opacity duration-75 absolute left-0 top-full pt-1 w-[240px] z-50 ${
                  isCatOpen
                    ? "visible opacity-100"
                    : "invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
                }`}
              >
                <div className="bg-white rounded-[10px] shadow-[0_14px_34px_rgba(22,34,41,0.14)] border border-border-subtle py-2 overflow-hidden">
                  {cat.children.map((child) => (
                    <Link
                      key={child.id}
                      href={`/tours?category=${encodeURIComponent(child.slug)}`}
                      onClick={() => onSelectCategory(null)}
                      className="block px-4 py-2.5 text-[14px] text-ink hover:bg-client-soft hover:text-client-primary focus:bg-client-soft focus:text-client-primary transition-colors"
                    >
                      {child.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      <Link
        href="/tours"
        prefetch={false}
        className={`py-2 transition-colors hover:text-client-primary ${
          pathname === "/tours" ? "text-client-primary font-semibold" : ""
        }`}
      >
        Tất Cả Tour
      </Link>

      <Link
        href="/news"
        className={`py-2 transition-colors hover:text-client-primary ${
          isNewsActive ? "text-client-primary font-semibold" : "text-ink"
        }`}
      >
        Tin Tức
      </Link>

      <Link
        href="/orders/lookup"
        className={`py-2 transition-colors hover:text-client-primary ${
          pathname === "/orders/lookup"
            ? "text-client-primary font-semibold"
            : "text-ink"
        }`}
      >
        Tra Cứu Đơn
      </Link>

      <Link
        href="/contact"
        className={`py-2 transition-colors hover:text-client-primary ${
          pathname === "/contact"
            ? "text-client-primary font-semibold"
            : "text-ink"
        }`}
      >
        Liên Hệ
      </Link>
    </nav>
  );
}
