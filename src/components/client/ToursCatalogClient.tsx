"use client";

import React from "react";
import Link from "next/link";
import { SmartImage } from "@/components/client/SmartImage";
import { ActiveFilterChips } from "./tours-catalog/ActiveFilterChips";
import { CatalogPagination } from "./tours-catalog/CatalogPagination";
import { CatalogToolbar } from "./tours-catalog/CatalogToolbar";
import { FilterSidebar } from "./tours-catalog/FilterSidebar";
import { MobileFilterDrawer } from "./tours-catalog/MobileFilterDrawer";
import { TourResultsGrid } from "./tours-catalog/TourResultsGrid";
import type { InitialToursResult } from "./tours-catalog/types";
import { useToursCatalogState } from "./tours-catalog/useToursCatalogState";

export type { InitialToursResult } from "./tours-catalog/types";

export function ToursCatalogClient({
  initialResult,
  initialQueryKey,
}: {
  initialResult: InitialToursResult;
  initialQueryKey: string;
}) {
  const {
    categories,
    upcomingMonths,
    urlFilters,
    draft,
    updateDraft,
    toggleTag,
    mobileFilterOpen,
    setMobileFilterOpen,
    isDesktop,
    tours,
    total,
    effectivePage,
    totalPages,
    loading,
    fetchError,
    retryFetch,
    navigateWithParams,
    handleApplyFilter,
    handleResetFilter,
    activeFilterChips,
    pageTitle,
    pageDescription,
    bannerImage,
  } = useToursCatalogState(initialResult, initialQueryKey);

  return (
    <>
      {/* Category Banner */}
      <section className="relative h-[200px] sm:h-[250px] bg-client-deep text-white overflow-hidden">
        <SmartImage
          src={bannerImage}
          alt={pageTitle}
          targetWidth={2000}
          quality={90}
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/25" />
        <div className="absolute inset-0 max-w-[1184px] mx-auto px-4 flex flex-col justify-end pb-7">
          <nav className="text-[12px] sm:text-[13px] text-white/85 flex items-center gap-2 mb-2">
            <Link
              href="/"
              className="hover:text-white underline-offset-2 hover:underline"
            >
              Trang chủ
            </Link>
            <span>&gt;</span>
            <span className="font-medium text-white">{pageTitle}</span>
          </nav>
          <h1 className="text-[24px] sm:text-[34px] font-bold leading-tight">
            {pageTitle}
          </h1>
        </div>
      </section>

      {/* Main Content */}
      <section className="max-w-[1184px] mx-auto px-4 py-8">
        {/* Category Description */}
        <div className="bg-white rounded-[12px] border border-border-subtle p-4 sm:p-5 mb-7 text-[14px] text-ink-muted leading-relaxed shadow-[0_2px_10px_rgba(22,34,41,0.05)]">
          {pageDescription}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Left Filter Sidebar */}
          {isDesktop && (
            <FilterSidebar
              draft={draft}
              categories={categories}
              upcomingMonths={upcomingMonths}
              onUpdateDraft={updateDraft}
              onToggleTag={toggleTag}
              onApply={handleApplyFilter}
              onReset={handleResetFilter}
            />
          )}

          {/* Right Tour List */}
          <div className="lg:col-span-9">
            <CatalogToolbar
              urlSort={urlFilters.sort}
              urlDeal={urlFilters.deal}
              loading={loading}
              toursCount={tours.length}
              total={total}
              onNavigateWithParams={navigateWithParams}
              onOpenMobileFilter={() => setMobileFilterOpen(true)}
            />

            <ActiveFilterChips
              chips={activeFilterChips}
              onResetAll={handleResetFilter}
            />

            <TourResultsGrid
              tours={tours}
              total={total}
              urlPage={urlFilters.page}
              effectivePage={effectivePage}
              totalPages={totalPages}
              loading={loading}
              fetchError={fetchError}
              onGoFirstPage={() => navigateWithParams({ page: 1 })}
              onRetry={retryFetch}
              onResetFilter={handleResetFilter}
            />

            {!fetchError && (
              <CatalogPagination
                effectivePage={effectivePage}
                totalPages={totalPages}
                onPageChange={(page) => navigateWithParams({ page })}
              />
            )}
          </div>
        </div>
      </section>

      {/* Mobile Filter Drawer (Sticky Footer pinned at 375px / 820px) */}
      {!isDesktop && mobileFilterOpen && (
        <MobileFilterDrawer
          draft={draft}
          categories={categories}
          upcomingMonths={upcomingMonths}
          onUpdateDraft={updateDraft}
          onToggleTag={toggleTag}
          onApply={handleApplyFilter}
          onReset={handleResetFilter}
          onClose={() => setMobileFilterOpen(false)}
        />
      )}
    </>
  );
}
