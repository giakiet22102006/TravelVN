"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  applyQuantityUpdate,
  buildCartKey,
  buildValidatedIdMap,
  calculateCheckedSubTotal,
  CART_STORAGE_KEY,
  clamp,
  loadInitialCartItems,
  persistCartItems,
  reconcileCartItems,
} from "./cart/cartStorage";
import type {
  AddToCartPayload,
  CartContextValue,
  CartItem,
  CartRefreshResult,
  CartValidatedDeparture,
  CartValidatedTour,
} from "./cart/cartTypes";

export { buildCartKey };
export type {
  AddToCartPayload,
  CartItem,
  CartRefreshResult,
  CartValidatedDeparture,
  CartValidatedTour,
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const itemsRef = useRef<CartItem[]>(items);
  itemsRef.current = items;

  useEffect(() => {
    setItems(loadInitialCartItems());
    setHydrated(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key !== CART_STORAGE_KEY) return;
      try {
        setItems(e.newValue ? JSON.parse(e.newValue) : []);
      } catch {
        setItems([]);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Only persist after initial client hydration to avoid overwriting stored items with []
  useEffect(() => {
    if (!hydrated) return;
    persistCartItems(items);
  }, [items, hydrated]);

  // Direct Booking mode: setting an active booking replaces any previous draft trip (max 1 active trip)
  const addItem = useCallback((payload: AddToCartPayload): boolean => {
    const cartKey = buildCartKey(
      payload.tourId,
      payload.departureLocation,
      payload.departureId
    );
    const nextAdult = clamp(
      payload.quantityAdult,
      0,
      Math.max(0, payload.stockAdult)
    );
    const nextChild = clamp(
      payload.quantityChild,
      0,
      Math.max(0, payload.stockChild)
    );
    const nextBaby = clamp(
      payload.quantityBaby,
      0,
      Math.max(0, payload.stockBaby)
    );

    if (nextAdult + nextChild + nextBaby <= 0) {
      return false;
    }

    const nextItem: CartItem = {
      ...payload,
      cartKey,
      singleRoomCount: clamp(payload.singleRoomCount ?? 0, 0, nextAdult),
      singleRoomSurcharge: payload.singleRoomSurcharge ?? 0,
      quantityAdult: nextAdult,
      quantityChild: nextChild,
      quantityBaby: nextBaby,
      checked: true,
      active: true,
    };

    setItems([nextItem]);
    return true;
  }, []);

  const updateQuantity = useCallback(
    (cartKey: string, tier: "adult" | "child" | "baby", quantity: number) => {
      setItems((prev) => applyQuantityUpdate(prev, cartKey, tier, quantity));
    },
    []
  );

  const updateSingleRoomCount = useCallback(
    (cartKey: string, count: number) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.cartKey !== cartKey || item.active === false) return item;
          return {
            ...item,
            singleRoomCount: clamp(count, 0, item.quantityAdult),
          };
        })
      );
    },
    []
  );

  const toggleCheck = useCallback((cartKey: string, checked?: boolean) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.cartKey !== cartKey) return item;
        if (item.active === false) return { ...item, checked: false };
        return { ...item, checked: checked ?? !item.checked };
      })
    );
  }, []);

  const toggleAll = useCallback((checked: boolean) => {
    setItems((prev) =>
      prev.map((item) =>
        item.active === false
          ? { ...item, checked: false }
          : { ...item, checked }
      )
    );
  }, []);

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCheckedItems = useCallback(() => {
    setItems((prev) => prev.filter((item) => !item.checked));
  }, []);

  const refreshCartFromServer = useCallback(async (): Promise<CartRefreshResult> => {
    const currentItems = itemsRef.current;
    if (currentItems.length === 0) {
      return { changed: false, notices: [] };
    }
    const tourIds = Array.from(new Set(currentItems.map((i) => i.tourId)));
    const departureIds = Array.from(
      new Set(
        currentItems
          .map((i) => i.departureId)
          .filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0
          )
      )
    );

    try {
      const res = await fetch("/api/client/cart/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourIds, departureIds }),
      });
      if (!res.ok) {
        return { changed: false, notices: [] };
      }
      const data = await res.json();
      if (!Array.isArray(data?.tours)) {
        return { changed: false, notices: [] };
      }
      const tourMap = buildValidatedIdMap<CartValidatedTour>(data.tours);
      const departureMap = buildValidatedIdMap<CartValidatedDeparture>(
        data?.departures
      );
      const summary = reconcileCartItems(
        itemsRef.current,
        tourMap,
        departureMap
      );
      setItems((prev) => reconcileCartItems(prev, tourMap, departureMap).items);
      return { changed: summary.changed, notices: summary.notices };
    } catch {
      return { changed: false, notices: [] };
    }
  }, []);

  const totalItemCount = useMemo(() => items.length, [items]);
  const checkedSubTotal = useMemo(
    () => calculateCheckedSubTotal(items),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      hydrated,
      addItem,
      updateQuantity,
      updateSingleRoomCount,
      toggleCheck,
      toggleAll,
      removeItem,
      clearCheckedItems,
      refreshCartFromServer,
      totalItemCount,
      checkedSubTotal,
    }),
    [
      items,
      hydrated,
      addItem,
      updateQuantity,
      updateSingleRoomCount,
      toggleCheck,
      toggleAll,
      removeItem,
      clearCheckedItems,
      refreshCartFromServer,
      totalItemCount,
      checkedSubTotal,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
