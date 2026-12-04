import { CART_COUPON_STORAGE_KEY } from "./types";

export function readSavedCouponCode(): string {
  if (typeof window === "undefined") return "";
  try {
    return (window.localStorage.getItem(CART_COUPON_STORAGE_KEY) || "")
      .trim()
      .toUpperCase();
  } catch {
    return "";
  }
}

export function writeSavedCouponCode(code: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(CART_COUPON_STORAGE_KEY, code);
    return true;
  } catch {
    return false;
  }
}

export function clearSavedCouponCode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(CART_COUPON_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
