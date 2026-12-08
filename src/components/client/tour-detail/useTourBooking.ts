"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/client/CartContext";
import { calcDiscountPercent } from "@/lib/format";
import type { TourDeparturePublic } from "@/types/ota";
import {
  pickEarliestDepartureForCity,
  type BookingFeedback,
  type TourDetailData,
} from "./types";

function resolveUnitPrice(promo: number, base: number): number {
  return promo > 0 ? promo : base;
}

function resolveDeparturePricingAndStock(
  tour: TourDetailData,
  activeDeparture: TourDeparturePublic | null
) {
  if (activeDeparture) {
    return {
      activeCode: activeDeparture.code || tour.code,
      activeDepartureDate: activeDeparture.departureDate || tour.departureDate,
      activeReturnDate: activeDeparture.returnDate || null,
      activeAirline: activeDeparture.airline || null,
      activeFlightOut: activeDeparture.flightOut || null,
      activeFlightBack: activeDeparture.flightBack || null,
      activeHotelStar: activeDeparture.hotelStar ?? tour.hotelStar ?? 4,
      activeSingleRoomSurcharge: activeDeparture.singleRoomSurcharge,
      oldAdult: activeDeparture.priceAdult,
      oldChild: activeDeparture.priceChild,
      oldBaby: activeDeparture.priceBaby,
      rawNewAdult: activeDeparture.priceNewAdult,
      unitAdult: resolveUnitPrice(
        activeDeparture.priceNewAdult,
        activeDeparture.priceAdult
      ),
      unitChild: resolveUnitPrice(
        activeDeparture.priceNewChild,
        activeDeparture.priceChild
      ),
      unitBaby: resolveUnitPrice(
        activeDeparture.priceNewBaby,
        activeDeparture.priceBaby
      ),
      stockAdult: activeDeparture.stockAdult,
      stockChild: activeDeparture.stockChild,
      stockBaby: activeDeparture.stockBaby,
    };
  }

  return {
    activeCode: tour.code,
    activeDepartureDate: tour.departureDate,
    activeReturnDate: null,
    activeAirline: null,
    activeFlightOut: null,
    activeFlightBack: null,
    activeHotelStar: tour.hotelStar ?? 4,
    activeSingleRoomSurcharge: tour.singleRoomSurcharge ?? 0,
    oldAdult: tour.priceAdult,
    oldChild: tour.priceChild,
    oldBaby: tour.priceBaby,
    rawNewAdult: tour.priceNewAdult,
    unitAdult: resolveUnitPrice(tour.priceNewAdult, tour.priceAdult),
    unitChild: resolveUnitPrice(tour.priceNewChild, tour.priceChild),
    unitBaby: resolveUnitPrice(tour.priceNewBaby, tour.priceBaby),
    stockAdult: tour.stockAdult,
    stockChild: tour.stockChild,
    stockBaby: tour.stockBaby,
  };
}

export function useTourBooking(tour: TourDetailData) {
  const router = useRouter();
  const { addItem } = useCart();

  const departures = useMemo<TourDeparturePublic[]>(
    () => (Array.isArray(tour.departures) ? tour.departures : []),
    [tour.departures]
  );

  const locationsList = useMemo(() => {
    if (departures.length > 0) {
      const distinct = Array.from(
        new Set(departures.map((d) => d.departureLocation).filter(Boolean))
      );
      if (distinct.length > 0) return distinct;
    }
    const locs = Array.isArray(tour.locations)
      ? (tour.locations as string[]).filter(Boolean)
      : [];
    return locs.length > 0 ? locs : ["Hà Nội"];
  }, [departures, tour.locations]);

  const initialCity = locationsList[0] || "Hà Nội";
  const initialDep = pickEarliestDepartureForCity(departures, initialCity);

  const [departureLocation, setDepartureLocation] = useState(initialCity);
  const [selectedDepartureId, setSelectedDepartureId] = useState<string | null>(
    initialDep?.id ?? null
  );

  const activeDeparture = useMemo(
    () => departures.find((d) => d.id === selectedDepartureId) ?? null,
    [departures, selectedDepartureId]
  );

  const resolved = resolveDeparturePricingAndStock(tour, activeDeparture);
  const {
    activeCode,
    activeDepartureDate,
    activeReturnDate,
    activeAirline,
    activeFlightOut,
    activeFlightBack,
    activeHotelStar,
    activeSingleRoomSurcharge,
    oldAdult,
    oldChild,
    oldBaby,
    rawNewAdult,
    unitAdult,
    unitChild,
    unitBaby,
    stockAdult,
    stockChild,
    stockBaby,
  } = resolved;

  const [qtyAdult, setQtyAdult] = useState(stockAdult > 0 ? 1 : 0);
  const [qtyChild, setQtyChild] = useState(0);
  const [qtyBaby, setQtyBaby] = useState(0);
  const [singleRoomCount, setSingleRoomCount] = useState(0);
  const [qtyHint, setQtyHint] = useState<string | null>(null);
  const [bookingFeedback, setBookingFeedback] =
    useState<BookingFeedback | null>(null);

  const minAdult = stockAdult > 0 ? 1 : 0;

  function applyDepartureSelection(dep: TourDeparturePublic | null) {
    if (!dep) {
      setSelectedDepartureId(null);
      return;
    }
    setSelectedDepartureId(dep.id);
    if (dep.departureLocation) {
      setDepartureLocation(dep.departureLocation);
    }
    const nextMinAdult = dep.stockAdult > 0 ? 1 : 0;
    setQtyAdult((prev) => {
      const clamped = Math.max(
        nextMinAdult,
        Math.min(dep.stockAdult, prev || nextMinAdult)
      );
      setSingleRoomCount((sr) => Math.min(sr, clamped));
      return clamped;
    });
    setQtyChild((prev) => Math.min(dep.stockChild, prev));
    setQtyBaby((prev) => Math.min(dep.stockBaby, prev));
    setQtyHint(null);
    setBookingFeedback(null);
  }

  function handleLocationChange(nextCity: string) {
    setDepartureLocation(nextCity);
    const earliest = pickEarliestDepartureForCity(departures, nextCity);
    if (earliest) {
      applyDepartureSelection(earliest);
    }
  }

  function handleSetQtyAdult(next: number) {
    setQtyAdult(next);
    setSingleRoomCount((sr) => Math.min(sr, next));
  }

  const singleRoomTotal = singleRoomCount * activeSingleRoomSurcharge;
  const totalAmount =
    qtyAdult * unitAdult +
    qtyChild * unitChild +
    qtyBaby * unitBaby +
    singleRoomTotal;
  const discount = calcDiscountPercent(oldAdult, rawNewAdult);

  function addCurrentSelectionToCart(redirectToCart = false) {
    if (qtyAdult + qtyChild + qtyBaby <= 0) {
      setBookingFeedback({
        type: "error",
        text: "Vui lòng chọn ít nhất 1 hành khách trước khi thêm vào giỏ hàng",
      });
      return;
    }

    const added = addItem({
      tourId: tour.id,
      slug: tour.slug,
      code: tour.code,
      name: tour.name,
      avatar: tour.avatar,
      departureDate: activeDepartureDate ? String(activeDepartureDate) : null,
      departureLocation,
      priceNewAdult: unitAdult,
      priceNewChild: unitChild,
      priceNewBaby: unitBaby,
      stockAdult,
      stockChild,
      stockBaby,
      quantityAdult: qtyAdult,
      quantityChild: qtyChild,
      quantityBaby: qtyBaby,
      departureId: activeDeparture?.id,
      departureCode: activeDeparture?.code,
      airline: activeAirline ?? undefined,
      flightOut: activeFlightOut ?? undefined,
      flightBack: activeFlightBack ?? undefined,
      singleRoomCount,
      singleRoomSurcharge: activeSingleRoomSurcharge,
    });

    if (!added) {
      setBookingFeedback({
        type: "error",
        text: "Số chỗ còn lại của tour này đã được chọn hết trong giỏ hàng.",
      });
      return;
    }

    if (redirectToCart) {
      router.push("/checkout");
      return;
    }

    setBookingFeedback({
      type: "success",
      text: "Đã chọn chuyến đi! Bấm tiếp tục để hoàn tất đặt tour.",
    });
  }

  return {
    departures,
    locationsList,
    departureLocation,
    selectedDepartureId,
    activeCode,
    activeDepartureDate,
    activeReturnDate,
    activeAirline,
    activeFlightOut,
    activeFlightBack,
    activeHotelStar,
    activeSingleRoomSurcharge,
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
    singleRoomCount,
    qtyHint,
    bookingFeedback,
    minAdult,
    singleRoomTotal,
    totalAmount,
    discount,
    setQtyAdult: handleSetQtyAdult,
    setQtyChild,
    setQtyBaby,
    setSingleRoomCount,
    setQtyHint,
    applyDepartureSelection,
    handleLocationChange,
    addCurrentSelectionToCart,
  };
}
