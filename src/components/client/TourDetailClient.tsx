"use client";

import React, { useMemo, useState } from "react";
import { PhoneCall } from "lucide-react";
import { useWishlist } from "@/components/client/WishlistContext";
import { TourCard, type TourCardData } from "@/components/client/TourCard";
import { TourReviewsSection } from "@/components/client/TourReviewsSection";
import { TourDepartureCalendar } from "@/components/client/TourDepartureCalendar";
import { RecentlyViewedSection } from "@/components/client/RecentlyViewedSection";
import type { TourAiReviewSummary } from "@/lib/ai";
import type { RatingBreakdownMap, TourReviewItem } from "@/lib/client-data";
import { DepartureBookingPanel } from "./tour-detail/DepartureBookingPanel";
import { StickyMobileBookingBar } from "./tour-detail/StickyMobileBookingBar";
import { TourGalleryLightbox } from "./tour-detail/TourGalleryLightbox";
import { TourHeaderSection } from "./tour-detail/TourHeaderSection";
import { TourInquiryModal } from "./tour-detail/TourInquiryModal";
import { TourItinerarySection } from "./tour-detail/TourItinerarySection";
import { TourOverviewSection } from "./tour-detail/TourOverviewSection";
import { TourPoliciesSection } from "./tour-detail/TourPoliciesSection";
import {
  DEFAULT_BREAKDOWN,
  dedupeGalleryImages,
  type ScheduleItem,
  type TourDetailData,
} from "./tour-detail/types";
import { useTourBooking } from "./tour-detail/useTourBooking";

export type { TourDetailData } from "./tour-detail/types";

export function TourDetailClient({
  tour,
  relatedTours,
  initialReviews = [],
  ratingBreakdown = DEFAULT_BREAKDOWN,
}: {
  tour: TourDetailData;
  relatedTours: TourCardData[];
  initialReviews?: TourReviewItem[];
  ratingBreakdown?: RatingBreakdownMap;
}) {
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [liveRatingStats, setLiveRatingStats] = useState({
    ratingAvg: tour.ratingAvg ?? 5.0,
    reviewCount: tour.reviewCount ?? 0,
  });
  const [activeDay, setActiveDay] = useState(1);
  const [inquiryOpen, setInquiryOpen] = useState(false);

  const booking = useTourBooking(tour);

  const tagsList = useMemo(() => {
    if (!Array.isArray(tour.tags)) return [];
    return (tour.tags as string[]).filter(Boolean);
  }, [tour.tags]);

  const galleryImages = useMemo(
    () => dedupeGalleryImages(tour.avatar, tour.images),
    [tour.avatar, tour.images]
  );

  const schedulesList = useMemo<ScheduleItem[]>(() => {
    if (!Array.isArray(tour.schedules)) return [];
    return (tour.schedules as ScheduleItem[]).filter(
      (s) => s && (s.title || s.description)
    );
  }, [tour.schedules]);

  function scrollToBookingBox() {
    const el = document.getElementById("booking-box");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  const aiSummary =
    tour.aiReviewSummary &&
    typeof tour.aiReviewSummary === "object" &&
    "overview" in (tour.aiReviewSummary as Record<string, unknown>)
      ? (tour.aiReviewSummary as TourAiReviewSummary)
      : null;

  return (
    <div className="max-w-[1184px] mx-auto px-4 py-4 sm:py-6">
      <TourHeaderSection
        tour={tour}
        activeHotelStar={booking.activeHotelStar}
        tagsList={tagsList}
        wishlisted={isWishlisted(tour.id)}
        onToggleWishlist={() => void toggleWishlist(tour)}
      />

      {/* Main Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Column: Gallery, Departure Calendar, Info, Schedule */}
        <div className="lg:col-span-7 space-y-6">
          <TourGalleryLightbox
            tourName={tour.name}
            galleryImages={galleryImages}
            discount={booking.discount}
          />

          <StickyMobileBookingBar
            discount={booking.discount}
            oldAdult={booking.oldAdult}
            unitAdult={booking.unitAdult}
            activeDepartureDate={booking.activeDepartureDate}
            stockAdult={booking.stockAdult}
            onJumpToBooking={scrollToBookingBox}
          />

          {booking.departures.length > 0 && (
            <TourDepartureCalendar
              departures={booking.departures}
              selectedDepartureId={booking.selectedDepartureId}
              onSelectDeparture={booking.applyDepartureSelection}
              selectedLocation={booking.departureLocation}
            />
          )}

          <TourOverviewSection information={tour.information} />

          <TourItinerarySection
            schedulesList={schedulesList}
            activeDay={activeDay}
            onSelectDay={setActiveDay}
          />

          <TourPoliciesSection
            vehicle={tour.vehicle}
            activeHotelStar={booking.activeHotelStar}
            activeSingleRoomSurcharge={booking.activeSingleRoomSurcharge}
            inclusions={tour.inclusions}
            exclusions={tour.exclusions}
            visaNotes={tour.visaNotes}
            pickupPoints={tour.pickupPoints}
          />

          <div className="bg-client-soft border border-client-border rounded-[14px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[14.5px] font-bold text-ink">
                Cần tư vấn lịch trình hoặc báo giá đoàn riêng?
              </p>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Để lại số điện thoại, chuyên viên VN.TRAVEL sẽ gọi lại hỗ trợ
                miễn phí cho hành trình này.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInquiryOpen(true)}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-4 h-[42px] rounded-[10px] bg-white border border-client-primary text-client-primary hover:bg-client-primary hover:text-white text-[13px] font-bold transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Tư vấn tour này / Yêu cầu gọi lại</span>
            </button>
          </div>
        </div>

        {/* Right Column: Sticky Booking Box "Chuyến Đi Của Bạn" */}
        <DepartureBookingPanel
          tour={tour}
          liveRatingStats={liveRatingStats}
          activeCode={booking.activeCode}
          activeDepartureDate={booking.activeDepartureDate}
          activeReturnDate={booking.activeReturnDate}
          activeAirline={booking.activeAirline}
          activeFlightOut={booking.activeFlightOut}
          activeFlightBack={booking.activeFlightBack}
          activeSingleRoomSurcharge={booking.activeSingleRoomSurcharge}
          departureLocation={booking.departureLocation}
          locationsList={booking.locationsList}
          discount={booking.discount}
          oldAdult={booking.oldAdult}
          oldChild={booking.oldChild}
          oldBaby={booking.oldBaby}
          unitAdult={booking.unitAdult}
          unitChild={booking.unitChild}
          unitBaby={booking.unitBaby}
          stockAdult={booking.stockAdult}
          stockChild={booking.stockChild}
          stockBaby={booking.stockBaby}
          qtyAdult={booking.qtyAdult}
          qtyChild={booking.qtyChild}
          qtyBaby={booking.qtyBaby}
          minAdult={booking.minAdult}
          singleRoomCount={booking.singleRoomCount}
          singleRoomTotal={booking.singleRoomTotal}
          totalAmount={booking.totalAmount}
          qtyHint={booking.qtyHint}
          bookingFeedback={booking.bookingFeedback}
          onLocationChange={booking.handleLocationChange}
          onSetQtyAdult={booking.setQtyAdult}
          onSetQtyChild={booking.setQtyChild}
          onSetQtyBaby={booking.setQtyBaby}
          onSetSingleRoomCount={booking.setSingleRoomCount}
          onSetQtyHint={booking.setQtyHint}
          onAddToCart={booking.addCurrentSelectionToCart}
        />
      </div>

      {/* Tour Reviews & AI Review Summary */}
      <TourReviewsSection
        tourId={tour.id}
        tourSlug={tour.slug}
        tourName={tour.name}
        initialStats={{
          ratingAvg: tour.ratingAvg ?? 5.0,
          reviewCount: tour.reviewCount ?? 0,
          ratingBreakdown,
          aiReviewSummary: aiSummary,
        }}
        initialReviews={initialReviews}
        onStatsChange={(next) => setLiveRatingStats(next)}
      />

      {/* Related Tours */}
      {relatedTours.length > 0 && (
        <section className="mt-14">
          <h2 className="text-[24px] sm:text-[28px] font-bold text-ink mb-6 text-center">
            Tour Liên Quan
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedTours.map((rel) => (
              <TourCard key={rel.id} tour={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed Tours */}
      <RecentlyViewedSection currentSlug={tour.slug} />

      <TourInquiryModal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        tourId={tour.id}
        tourName={tour.name}
        departureDate={booking.activeDepartureDate}
      />
    </div>
  );
}
