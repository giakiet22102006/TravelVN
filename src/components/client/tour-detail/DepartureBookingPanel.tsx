"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  ShoppingCart,
} from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";
import { BookingSummarySpecs } from "./BookingSummarySpecs";
import { PassengerStepperRow } from "./PassengerStepperRow";
import { SingleRoomStepper } from "./SingleRoomStepper";
import type {
  BookingFeedback,
  LiveRatingStats,
  PassengerTierConfig,
  TourDetailData,
} from "./types";

interface DepartureBookingPanelProps {
  tour: TourDetailData;
  liveRatingStats: LiveRatingStats;
  activeCode: string;
  activeDepartureDate: Date | string | null | undefined;
  activeReturnDate: Date | string | null;
  activeAirline: string | null;
  activeFlightOut: string | null;
  activeFlightBack: string | null;
  activeSingleRoomSurcharge: number;
  departureLocation: string;
  locationsList: string[];
  discount: number;
  oldAdult: number;
  oldChild: number;
  oldBaby: number;
  unitAdult: number;
  unitChild: number;
  unitBaby: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  qtyAdult: number;
  qtyChild: number;
  qtyBaby: number;
  minAdult: number;
  singleRoomCount: number;
  singleRoomTotal: number;
  totalAmount: number;
  qtyHint: string | null;
  bookingFeedback: BookingFeedback | null;
  onLocationChange: (city: string) => void;
  onSetQtyAdult: (next: number) => void;
  onSetQtyChild: (next: number) => void;
  onSetQtyBaby: (next: number) => void;
  onSetSingleRoomCount: React.Dispatch<React.SetStateAction<number>>;
  onSetQtyHint: (hint: string | null) => void;
  onAddToCart: (redirectToCart: boolean) => void;
}

export function DepartureBookingPanel({
  tour,
  liveRatingStats,
  activeCode,
  activeDepartureDate,
  activeReturnDate,
  activeAirline,
  activeFlightOut,
  activeFlightBack,
  activeSingleRoomSurcharge,
  departureLocation,
  locationsList,
  discount,
  oldAdult,
  oldChild,
  oldBaby,
  unitAdult,
  unitChild,
  unitBaby,
  stockAdult,
  stockChild,
  stockBaby,
  qtyAdult,
  qtyChild,
  qtyBaby,
  minAdult,
  singleRoomCount,
  singleRoomTotal,
  totalAmount,
  qtyHint,
  bookingFeedback,
  onLocationChange,
  onSetQtyAdult,
  onSetQtyChild,
  onSetQtyBaby,
  onSetSingleRoomCount,
  onSetQtyHint,
  onAddToCart,
}: DepartureBookingPanelProps) {
  const passengerTiers: PassengerTierConfig[] = [
    {
      name: "Người lớn",
      label: "Người lớn:",
      oldPrice: oldAdult,
      unitPrice: unitAdult,
      qty: qtyAdult,
      minQty: minAdult,
      stock: stockAdult,
      setQty: onSetQtyAdult,
    },
    {
      name: "Trẻ em",
      label: "Trẻ em:",
      oldPrice: oldChild,
      unitPrice: unitChild,
      qty: qtyChild,
      minQty: 0,
      stock: stockChild,
      setQty: onSetQtyChild,
    },
    {
      name: "Em bé",
      label: "Em bé:",
      oldPrice: oldBaby,
      unitPrice: unitBaby,
      qty: qtyBaby,
      minQty: 0,
      stock: stockBaby,
      setQty: onSetQtyBaby,
    },
  ];

  return (
    <div
      id="booking-box"
      className="lg:col-span-5 lg:sticky lg:top-[112px] scroll-mt-28"
    >
      <div className="bg-white rounded-[14px] p-4 sm:p-5 border border-border-subtle shadow-md">
        <h2 className="text-[19px] font-bold text-ink mb-3">
          Chuyến Đi Của Bạn
        </h2>

        <BookingSummarySpecs
          tour={tour}
          liveRatingStats={liveRatingStats}
          activeCode={activeCode}
          activeDepartureDate={activeDepartureDate}
          activeReturnDate={activeReturnDate}
          activeAirline={activeAirline}
          activeFlightOut={activeFlightOut}
          activeFlightBack={activeFlightBack}
        />

        {/* Departure Location Select */}
        <div className="py-3 border-b border-border-subtle">
          <label
            htmlFor="detail-departure-location"
            className="block text-[13px] font-semibold text-ink mb-1.5"
          >
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-client-primary" />
              Khởi Hành Tại:
            </span>
          </label>
          <select
            id="detail-departure-location"
            value={departureLocation}
            onChange={(e) => onLocationChange(e.target.value)}
            className="w-full h-[38px] px-3 rounded-[8px] border border-border-strong bg-white text-[13px] font-medium text-ink focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/30"
          >
            {locationsList.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        {/* Passenger Quantities */}
        <div className="py-3 border-b border-border-subtle space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink">
              Số Lượng Hành Khách
            </p>
            {discount > 0 && (
              <div className="text-[12px] flex items-center gap-1.5 tabular-nums">
                <span className="text-ink-muted">Giá gốc:</span>
                <span className="text-ink-muted line-through">
                  {formatCurrencyVND(oldAdult)}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-client-accent/10 text-client-accent font-bold text-[11px] tabular-nums">
                  -{discount}%
                </span>
              </div>
            )}
          </div>

          <p className="text-[11px] text-ink-muted tabular-nums">
            Chỗ còn theo hạng vé: {stockAdult} Người lớn · {stockChild} Trẻ em ·{" "}
            {stockBaby} Em bé
          </p>

          {passengerTiers.map((tier) => (
            <PassengerStepperRow
              key={tier.label}
              tier={tier}
              onHint={onSetQtyHint}
            />
          ))}

          <SingleRoomStepper
            surcharge={activeSingleRoomSurcharge}
            singleRoomCount={singleRoomCount}
            singleRoomTotal={singleRoomTotal}
            qtyAdult={qtyAdult}
            onSetSingleRoomCount={onSetSingleRoomCount}
          />

          {qtyHint && (
            <p
              role="status"
              className="text-[12px] text-status-warn bg-status-warn-bg border border-status-warn-border rounded-[8px] px-3 py-1.5 font-medium"
            >
              {qtyHint}
            </p>
          )}
        </div>

        {/* Total Row */}
        <div className="py-3 flex items-center justify-between">
          <span className="text-[15px] font-semibold text-ink">Tổng cộng:</span>
          <span className="text-[20px] font-extrabold text-client-accent tabular-nums">
            {formatCurrencyVND(totalAmount)}
          </span>
        </div>

        {bookingFeedback && (
          <div
            className={`mb-4 p-3 rounded-[8px] text-[13px] flex flex-col gap-1.5 ${
              bookingFeedback.type === "success"
                ? "bg-status-success-bg text-status-success border border-status-success-border"
                : "bg-status-danger-bg text-status-danger border border-status-danger-border"
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {bookingFeedback.type === "success" && (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{bookingFeedback.text}</span>
            </div>
            {bookingFeedback.type === "success" && (
              <Link
                href="/cart"
                className="text-client-primary font-bold underline underline-offset-2 self-start"
              >
                Xem Giỏ Hàng &amp; Thanh Toán →
              </Link>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onAddToCart(false)}
            className="w-full h-[46px] rounded-[8px] bg-client-primary hover:bg-client-primary-hover text-white font-semibold text-[15px] inline-flex items-center justify-center gap-2 transition-colors shadow"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Thêm Vào Giỏ Hàng</span>
          </button>

          <button
            type="button"
            onClick={() => onAddToCart(true)}
            className="w-full h-[42px] rounded-[8px] border border-client-primary text-client-primary hover:bg-client-soft font-semibold text-[14px] transition-colors"
          >
            Đặt Tour Ngay
          </button>
        </div>

        {/* Compact 3-Bullet Trust Guarantee Box */}
        <div className="mt-4 pt-3.5 border-t border-border-subtle">
          <ul className="space-y-1.5 text-[12px] text-ink-muted">
            <li className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-status-success shrink-0" />
              <span className="font-medium text-ink">
                Giá trọn gói minh bạch
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-client-primary shrink-0" />
              <span className="font-medium text-ink">
                Giữ chỗ 15 phút an toàn
              </span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-client-primary shrink-0" />
              <span className="font-medium text-ink">
                Hỗ trợ đổi lịch trước 7 ngày
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
