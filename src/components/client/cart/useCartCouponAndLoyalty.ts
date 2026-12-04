"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClientUserProfile } from "@/components/client/ClientLayoutShell";
import {
  ACTIVE_COUPONS,
  evaluateCouponEligibility,
  findCouponDefinition,
  type CouponDefinition,
} from "@/lib/knowledge/coupons";
import { calculateMaxRedeemablePoints, POINT_VALUE_VND } from "@/lib/loyalty";
import {
  clearSavedCouponCode,
  readSavedCouponCode,
  writeSavedCouponCode,
} from "./storage";
import {
  computePreviewDiscount,
  getCouponSuccessText,
  type CouponFeedback,
} from "./types";

interface UseCartCouponAndLoyaltyParams {
  hydrated: boolean;
  checkedSubTotal: number;
  currentUser: ClientUserProfile | null;
  paidOrderCount: number;
  loyaltyLoaded: boolean;
}

export function useCartCouponAndLoyalty({
  hydrated,
  checkedSubTotal,
  currentUser,
  paidOrderCount,
  loyaltyLoaded,
}: UseCartCouponAndLoyaltyParams) {
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponFeedback, setCouponFeedback] = useState<CouponFeedback | null>(
    null
  );
  const [usePoints, setUsePoints] = useState(false);
  const [redeemPointsInput, setRedeemPointsInput] = useState(0);
  const didRestoreCouponRef = useRef(false);

  const activeCouponList = useMemo(
    () => ACTIVE_COUPONS.filter((c) => c.active),
    []
  );

  const couponContext = useMemo(
    () => ({
      subTotal: checkedSubTotal,
      isAuthenticated: Boolean(currentUser),
      memberTier: currentUser?.memberTier ?? "BRONZE",
      paidOrderCount,
    }),
    [checkedSubTotal, currentUser, paidOrderCount]
  );

  // Reset points redemption when user logs out
  useEffect(() => {
    if (!currentUser?.id) {
      setUsePoints(false);
      setRedeemPointsInput(0);
    }
  }, [currentUser?.id]);

  // Restore cached coupon only after cart hydration and (if logged in) loyalty fetch settle
  useEffect(() => {
    if (!hydrated || (currentUser && !loyaltyLoaded)) return;
    if (didRestoreCouponRef.current) return;
    didRestoreCouponRef.current = true;

    const saved = readSavedCouponCode();
    if (!saved) return;

    const couponDef = findCouponDefinition(saved);
    if (!couponDef || !couponDef.active) {
      clearSavedCouponCode();
      return;
    }

    const elig = evaluateCouponEligibility(couponDef, couponContext);
    if (elig.eligible) {
      setAppliedCoupon(couponDef.code);
      setCouponInput(couponDef.code);
      setCouponFeedback({
        type: "success",
        text: getCouponSuccessText(couponDef.code),
      });
    } else {
      clearSavedCouponCode();
    }
  }, [hydrated, currentUser, loyaltyLoaded, couponContext]);

  const appliedCouponDef = useMemo(
    () => (appliedCoupon ? findCouponDefinition(appliedCoupon) : null),
    [appliedCoupon]
  );

  const appliedCouponEligibility = useMemo(() => {
    if (!appliedCouponDef) return null;
    return evaluateCouponEligibility(appliedCouponDef, couponContext);
  }, [appliedCouponDef, couponContext]);

  const discount = useMemo(() => {
    if (!appliedCoupon || !appliedCouponEligibility?.eligible) return 0;
    return computePreviewDiscount(appliedCoupon, checkedSubTotal);
  }, [appliedCoupon, appliedCouponEligibility, checkedSubTotal]);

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

  // Auto-clear an applied coupon if cart or auth state later makes it ineligible
  useEffect(() => {
    if (!hydrated || (currentUser && !loyaltyLoaded)) return;
    if (!appliedCoupon) return;
    if (!appliedCouponEligibility || !appliedCouponEligibility.eligible) {
      const reasonText =
        appliedCouponEligibility?.reason ||
        `Mã ${appliedCoupon} không còn đủ điều kiện áp dụng.`;
      setAppliedCoupon("");
      clearSavedCouponCode();
      setCouponFeedback({
        type: "error",
        text: reasonText,
      });
    }
  }, [
    hydrated,
    currentUser,
    loyaltyLoaded,
    appliedCoupon,
    appliedCouponEligibility,
  ]);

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

  const clearCoupon = useCallback(() => {
    setAppliedCoupon("");
    setCouponInput("");
    setCouponFeedback(null);
    clearSavedCouponCode();
  }, []);

  const applyEligibleCoupon = useCallback(
    (couponDef: CouponDefinition) => {
      const elig = evaluateCouponEligibility(couponDef, couponContext);
      if (!elig.eligible) {
        setAppliedCoupon("");
        clearSavedCouponCode();
        setCouponFeedback({
          type: "error",
          text: elig.reason || `Mã ${couponDef.code} chưa đủ điều kiện áp dụng.`,
        });
        return;
      }

      setAppliedCoupon(couponDef.code);
      setCouponInput(couponDef.code);
      writeSavedCouponCode(couponDef.code);
      setCouponFeedback({
        type: "success",
        text: getCouponSuccessText(couponDef.code),
      });
    },
    [couponContext]
  );

  const handleSelectCouponCard = useCallback(
    (couponDef: CouponDefinition) => {
      if (appliedCoupon === couponDef.code) {
        clearCoupon();
        return;
      }
      applyEligibleCoupon(couponDef);
    },
    [appliedCoupon, applyEligibleCoupon, clearCoupon]
  );

  const handleApplyCoupon = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const code = couponInput.trim().toUpperCase();
      if (!code) {
        clearCoupon();
        return;
      }

      const couponDef = findCouponDefinition(code);
      if (!couponDef || !couponDef.active) {
        setAppliedCoupon("");
        clearSavedCouponCode();
        const suggestedCodes = activeCouponList
          .slice(0, 2)
          .map((c) => c.code)
          .join(" hoặc ");
        setCouponFeedback({
          type: "error",
          text: suggestedCodes
            ? `Mã "${code}" không hợp lệ. Thử dùng ${suggestedCodes}.`
            : `Mã "${code}" không hợp lệ.`,
        });
        return;
      }

      applyEligibleCoupon(couponDef);
    },
    [activeCouponList, applyEligibleCoupon, clearCoupon, couponInput]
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
