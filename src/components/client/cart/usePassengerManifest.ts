"use client";

import { useEffect, useMemo, useState } from "react";
import type { CartItem } from "@/components/client/CartContext";
import type { OrderPassengerInput, SavedTravelerItem } from "@/types/ota";
import { buildPassengerSlots } from "./checkoutHelpers";
import { TIER_LABELS, type PassengerSlotMeta } from "./types";

interface UsePassengerManifestParams {
  checkedItems: CartItem[];
  currentUserId: string | undefined;
  fullName: string;
  onClearPassengerError: () => void;
}

export function usePassengerManifest({
  checkedItems,
  currentUserId,
  fullName,
  onClearPassengerError,
}: UsePassengerManifestParams) {
  const [saveTravelers, setSaveTravelers] = useState(false);
  const [slotQuickFillHints, setSlotQuickFillHints] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    if (!currentUserId) {
      setSaveTravelers(false);
      setSlotQuickFillHints({});
    }
  }, [currentUserId]);

  const passengerSlots = useMemo(
    () => buildPassengerSlots(checkedItems),
    [checkedItems]
  );

  const [passengers, setPassengers] = useState<OrderPassengerInput[]>([]);

  useEffect(() => {
    setPassengers((prev) =>
      passengerSlots.map((slot, idx) => {
        const existing = prev[idx];
        return {
          fullName: existing?.fullName || "",
          gender: existing?.gender || "MALE",
          birthDate: existing?.birthDate || "",
          tier: slot.tier,
          documentNumber: existing?.documentNumber || "",
        };
      })
    );
  }, [passengerSlots]);

  function clearSlotQuickFillHint(slotKey: string | undefined) {
    if (!slotKey) return;
    setSlotQuickFillHints((prev) => {
      if (!prev[slotKey]) return prev;
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
  }

  function updatePassengerField(
    index: number,
    field: keyof OrderPassengerInput,
    value: string
  ) {
    setPassengers((prev) =>
      prev.map((p, idx) => (idx === index ? { ...p, [field]: value } : p))
    );
    onClearPassengerError();
    if (field === "fullName" || field === "birthDate") {
      clearSlotQuickFillHint(passengerSlots[index]?.key);
    }
  }

  function quickFillFirstPassenger() {
    const trimmed = fullName.trim();
    if (!trimmed || passengers.length === 0) return;
    setPassengers((prev) =>
      prev.map((p, idx) => (idx === 0 ? { ...p, fullName: trimmed } : p))
    );
    onClearPassengerError();
    clearSlotQuickFillHint(passengerSlots[0]?.key);
  }

  function quickFillSlotFromTraveler(
    slotIndex: number,
    slot: PassengerSlotMeta,
    traveler: SavedTravelerItem
  ) {
    setPassengers((prev) =>
      prev.map((p, idx) =>
        idx === slotIndex
          ? {
              ...p,
              fullName: traveler.fullName,
              gender: traveler.gender,
              birthDate: traveler.birthDate,
              tier: slot.tier,
              documentNumber: traveler.documentNumber || "",
            }
          : p
      )
    );
    onClearPassengerError();
    setSlotQuickFillHints((prev) => {
      const next = { ...prev };
      if (traveler.defaultTier !== slot.tier) {
        next[slot.key] = `Hành khách mặc định hạng ${TIER_LABELS[traveler.defaultTier]}, hệ thống giữ nguyên hạng vé ${TIER_LABELS[slot.tier]} theo suất đã chọn.`;
      } else {
        delete next[slot.key];
      }
      return next;
    });
  }

  return {
    passengerSlots,
    passengers,
    saveTravelers,
    setSaveTravelers,
    slotQuickFillHints,
    updatePassengerField,
    quickFillFirstPassenger,
    quickFillSlotFromTraveler,
  };
}
