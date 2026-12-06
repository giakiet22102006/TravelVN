"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClientUserProfile } from "@/components/client/ClientLayoutShell";
import type { CouponDefinition } from "@/lib/knowledge/coupons";
import { calculateMaxRedeemablePoints, POINT_VALUE_VND } from "@/lib/loyalty";
import {
  clearSavedCouponCode,
  readSavedCouponCode,
  writeSavedCouponCode,
} from "./storage";
import type { CouponFeedback } from "./types";

interface UseCartCouponAndLoyaltyParams {
  hydrated: boolean;
  checkedSubTotal: number;
  currentUser: ClientUserProfile | null;
  paidOrderCount: number;
  loyaltyLoaded: boolean;
  tourIds?: string[];
}

interface ValidateCouponApiResponse {
  valid?: boolean;
  eligible?: boolean;
  discount?: number;
  coupon?: CouponDefinition | null;
  reason?: string;
  requiresAuth?: boolean;
}

function formatCouponSuccessText(coupon: CouponDefinition): string {
  if (coupon.discountType === "fixed") {
    return `Áp dụng mã ${coupon.code} thành công: Giảm ${coupon.maxDiscountVND.toLocaleString("vi-VN")}đ!`;
  }
  return `Áp dụng mã ${coupon.code} thành công: Giảm ${coupon.value}% (tối đa ${coupon.maxDiscountVND.toLocaleString("vi-VN")}đ)!`;
}

export function useCartCouponAndLoyalty({
  hydrated,
  checkedSubTotal,
  currentUser,
  paidOrderCount,
  loyaltyLoaded,
  tourIds = [],
}: UseCartCouponAndLoyaltyParams) {
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [activeCouponList, setActiveCouponList] = useState<CouponDefinition[]>(
    []
  );
  const [couponFeedback, setCouponFeedback] = useState<CouponFeedback | null>(
    null
  );
  const [usePoints, setUsePoints] = useState(false);
  const [redeemPointsInput, setRedeemPointsInput] = useState(0);
  const didRestoreCouponRef = useRef(false);

  const tourIdsKey = tourIds.join(",");

  const couponContext = useMemo(
    () => ({
      subTotal: checkedSubTotal,
      isAuthenticated: Boolean(currentUser),
      memberTier: currentUser?.memberTier ?? "BRONZE",
      paidOrderCount,
    }),
    [checkedSubTotal, currentUser, paidOrderCount]
  );

  // Load live active coupons from PostgreSQL
  useEffect(() => {
    let cancelled = false;
    async function loadCoupons() {
      try {
        const res = await fetch("/api/client/coupons/validate", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { coupons?: CouponDefinition[] };
        if (!cancelled && Array.isArray(data.coupons)) {
          setActiveCouponList(data.coupons);
        }
      } catch {
        // Keep empty list on transient error
      }
    }
    void loadCoupons();
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset points redemption when user logs out
  useEffect(() => {
    if (!currentUser?.id) {
      setUsePoints(false);
      setRedeemPointsInput(0);
    }
  }, [currentUser?.id]);

  const clearCoupon = useCallback(() => {
    setAppliedCoupon("");
    setDiscount(0);
    setCouponInput("");
    setCouponFeedback(null);
    clearSavedCouponCode();
  }, []);

  const validateCouponCode = useCallback(
    async (
      rawCode: string,
      options?: { silentError?: boolean }
    ): Promise<boolean> => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        clearCoupon();
        return false;
      }

      try {
        const res = await fetch("/api/client/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            subTotal: checkedSubTotal,
            tourIds: tourIdsKey ? tourIdsKey.split(",") : [],
          }),
        });
        const data = (await res.json()) as ValidateCouponApiResponse;

        if (!res.ok || !data.valid || !data.eligible || !data.coupon) {
          setAppliedCoupon("");
          setDiscount(0);
          clearSavedCouponCode();
          if (!options?.silentError) {
            setCouponFeedback({
              type: "error",
              text: data.reason || `Mã "${code}" chưa đủ điều kiện áp dụng.`,
            });
          }
          return false;
        }

        setAppliedCoupon(data.coupon.code);
        setDiscount(Math.max(0, Number(data.discount) || 0));
        setCouponInput(data.coupon.code);
        writeSavedCouponCode(data.coupon.code);
        setCouponFeedback({
          type: "success",
          text: formatCouponSuccessText(data.coupon),
        });
        return true;
      } catch {
        if (!options?.silentError) {
          setCouponFeedback({
            type: "error",
            text: "Không thể kiểm tra mã giảm giá lúc này, vui lòng thử lại.",
          });
        }
        return false;
      }
    },
    [checkedSubTotal, clearCoupon, tourIdsKey]
  );

  // Restore cached coupon once hydration & loyalty settle
  useEffect(() => {
    if (!hydrated || (currentUser && !loyaltyLoaded)) return;
    if (didRestoreCouponRef.current) return;
    didRestoreCouponRef.current = true;

    const saved = readSavedCouponCode();
    if (!saved) return;
    void validateCouponCode(saved, { silentError: true });
  }, [hydrated, currentUser, loyaltyLoaded, validateCouponCode]);

  // Re-validate applied coupon when subtotal, items, or auth changes
  useEffect(() => {
    if (!appliedCoupon || !hydrated) return;
    void validateCouponCode(appliedCoupon);
  }, [appliedCoupon, checkedSubTotal, currentUser?.id, tourIdsKey, hydrated, validateCouponCode]);

  const postCouponSubTotal = Math.max(0, checkedSubTotal - discount);
  const availablePoints = Math.max(
    0,
    Math.floor(currentUser?.loyaltyPoints ?? 0)
  );
  const maxRedeemablePoints = currentUser
    ? calculateMaxRedeemablePoints(postCouponSubTotal, availablePoints)
    : 0;
  const effectiveRedeemPoints =
    currentUser && usePoints
      ? Math.min(Math.max(0, Math.floor(redeemPointsInput)), maxRedeemablePoints)
      : 0;
  const pointsDiscount = effectiveRedeemPoints * POINT_VALUE_VND;
  const finalTotal = Math.max(0, postCouponSubTotal - pointsDiscount);

  // Dynamically clamp redeemPointsInput whenever maxRedeemablePoints shrinks
  useEffect(() => {
    if (!currentUser || !usePoints) return;
    setRedeemPointsInput((prev) => {
      const clamped = Math.min(
        Math.max(0, Math.floor(prev)),
        maxRedeemablePoints
      );
      return clamped === prev ? prev : clamped;
    });
  }, [currentUser, usePoints, maxRedeemablePoints]);

  const handleSelectCouponCard = useCallback(
    (couponDef: CouponDefinition) => {
      if (appliedCoupon === couponDef.code) {
        clearCoupon();
        return;
      }
      void validateCouponCode(couponDef.code);
    },
    [appliedCoupon, clearCoupon, validateCouponCode]
  );

  const handleApplyCoupon = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      void validateCouponCode(couponInput);
    },
    [couponInput, validateCouponCode]
  );

  const resetPointsRedemption = useCallback(() => {
    setUsePoints(false);
    setRedeemPointsInput(0);
  }, []);

  const handleToggleUsePoints = useCallback(
    (checked: boolean) => {
      setUsePoints(checked);
      if (checked && maxRedeemablePoints > 0) {
        setRedeemPointsInput((prev) =>
          prev > 0 ? Math.min(prev, maxRedeemablePoints) : maxRedeemablePoints
        );
      }
    },
    [maxRedeemablePoints]
  );

  return {
    couponInput,
    setCouponInput,
    appliedCoupon,
    couponFeedback,
    activeCouponList,
    couponContext,
    discount,
    availablePoints,
    maxRedeemablePoints,
    effectiveRedeemPoints,
    pointsDiscount,
    finalTotal,
    usePoints,
    setUsePoints,
    handleToggleUsePoints,
    setRedeemPointsInput,
    clearCoupon,
    handleSelectCouponCard,
    handleApplyCoupon,
    resetPointsRedemption,
  };
}
