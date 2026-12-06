"use client";

import React, { useState } from "react";
import { AlertCircle, X } from "lucide-react";
import type { CartItem } from "@/components/client/CartContext";
import { CartItemRow } from "./CartItemRow";

interface CartItemsListProps {
  items: CartItem[];
  syncNotices: string[];
  onDismissSyncNotices: () => void;
  onRemoveItem: (cartKey: string) => void;
  onUpdateQuantity: (
    cartKey: string,
    tier: "adult" | "child" | "baby",
    quantity: number
  ) => void;
  onUpdateSingleRoomCount: (cartKey: string, count: number) => void;
}

function computeBucketUsage(items: CartItem[], item: CartItem) {
  return items.reduce(
    (acc, other) => {
      const sameBucket = item.departureId
        ? other.departureId === item.departureId
        : !other.departureId && other.tourId === item.tourId;
      if (!sameBucket) return acc;
      return {
        adult: acc.adult + other.quantityAdult,
        child: acc.child + other.quantityChild,
        baby: acc.baby + other.quantityBaby,
      };
    },
    { adult: 0, child: 0, baby: 0 }
  );
}

export function CartItemsList({
  items,
  syncNotices,
  onDismissSyncNotices,
  onRemoveItem,
  onUpdateQuantity,
  onUpdateSingleRoomCount,
}: CartItemsListProps) {
  const [itemQtyHints, setItemQtyHints] = useState<Record<string, string>>({});

  function handleSetQtyHint(cartKey: string, hint: string) {
    setItemQtyHints((prev) => ({ ...prev, [cartKey]: hint }));
  }

  function handleClearQtyHint(cartKey: string) {
    setItemQtyHints((prev) => {
      if (!prev[cartKey]) return prev;
      const next = { ...prev };
      delete next[cartKey];
      return next;
    });
  }

  return (
    <>
      {syncNotices.length > 0 && (
        <div
          role="status"
          className="rounded-[12px] bg-status-warn-bg border border-status-warn-border p-3.5 text-[12.5px] text-status-warn flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-status-warn" />
            <ul className="space-y-1">
              {syncNotices.map((notice, idx) => (
                <li key={idx}>{notice}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            aria-label="Đóng thông báo cập nhật giỏ hàng"
            onClick={onDismissSyncNotices}
            className="p-1 text-status-warn hover:text-ink rounded shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active Booking Header */}
      <div className="py-2 flex items-center justify-between border-b border-subtle text-[13px]">
        <span className="font-semibold text-ink">Chuyến đi đang đặt</span>
        <span className="text-ink-muted">Đặt tour trực tiếp • 1 lịch khởi hành / đơn</span>
      </div>

      {/* Active Trip Card */}
      <div className="divide-y divide-subtle">
        {items.map((item) => (
          <CartItemRow
            key={item.cartKey}
            item={item}
            usedBySameBucket={computeBucketUsage(items, item)}
            qtyHint={itemQtyHints[item.cartKey]}
            onSetQtyHint={handleSetQtyHint}
            onClearQtyHint={handleClearQtyHint}
            onRemoveItem={onRemoveItem}
            onUpdateQuantity={onUpdateQuantity}
            onUpdateSingleRoomCount={onUpdateSingleRoomCount}
          />
        ))}
      </div>
    </>
  );
}
