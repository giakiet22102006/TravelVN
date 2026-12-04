"use client";

import React from "react";
import Link from "next/link";
import { BedDouble, Minus, Plane, Plus, Trash2 } from "lucide-react";
import type { CartItem } from "@/components/client/CartContext";
import { SmartImage } from "@/components/client/SmartImage";
import { formatDateVN } from "@/lib/format";

export interface CartItemRowProps {
  item: CartItem;
  usedBySameBucket: { adult: number; child: number; baby: number };
  qtyHint: string | undefined;
  onSetQtyHint: (cartKey: string, hint: string) => void;
  onClearQtyHint: (cartKey: string) => void;
  onToggleCheck: (cartKey: string) => void;
  onRemoveItem: (cartKey: string) => void;
  onUpdateQuantity: (
    cartKey: string,
    tier: "adult" | "child" | "baby",
    quantity: number
  ) => void;
  onUpdateSingleRoomCount: (cartKey: string, count: number) => void;
}

export function CartItemRow({
  item,
  usedBySameBucket,
  qtyHint,
  onSetQtyHint,
  onClearQtyHint,
  onToggleCheck,
  onRemoveItem,
  onUpdateQuantity,
  onUpdateSingleRoomCount,
}: CartItemRowProps) {
  const isInactive = item.active === false;
  const singleCount = item.singleRoomCount || 0;
  const singleUnitPrice = item.singleRoomSurcharge || 0;

  const tierRows = [
    {
      name: "Người lớn",
      label: "Người lớn:",
      tier: "adult" as const,
      qty: item.quantityAdult,
      minQty: item.stockAdult > 0 ? 1 : 0,
      totalUsed: usedBySameBucket.adult,
      stock: item.stockAdult,
      price: item.priceNewAdult,
    },
    {
      name: "Trẻ em",
      label: "Trẻ em:",
      tier: "child" as const,
      qty: item.quantityChild,
      minQty: 0,
      totalUsed: usedBySameBucket.child,
      stock: item.stockChild,
      price: item.priceNewChild,
    },
    {
      name: "Em bé",
      label: "Em bé:",
      tier: "baby" as const,
      qty: item.quantityBaby,
      minQty: 0,
      totalUsed: usedBySameBucket.baby,
      stock: item.stockBaby,
      price: item.priceNewBaby,
    },
  ];

  function handleDecrease(row: (typeof tierRows)[number], atMin: boolean) {
    if (isInactive) return;
    if (atMin) {
      if (row.tier === "adult") {
        onSetQtyHint(
          item.cartKey,
          "Tối thiểu 1 Người lớn — bấm biểu tượng thùng rác nếu muốn xóa tour."
        );
      }
      return;
    }
    onClearQtyHint(item.cartKey);
    onUpdateQuantity(item.cartKey, row.tier, row.qty - 1);
  }

  function handleIncrease(row: (typeof tierRows)[number], atMax: boolean) {
    if (isInactive) return;
    if (atMax) {
      onSetQtyHint(
        item.cartKey,
        `Chỉ còn tối đa ${row.stock} chỗ cho hạng vé ${row.name}.`
      );
      return;
    }
    onClearQtyHint(item.cartKey);
    onUpdateQuantity(item.cartKey, row.tier, row.qty + 1);
  }

  return (
    <div
      className={`py-5 flex flex-col lg:flex-row gap-4 lg:items-start justify-between ${
        isInactive ? "opacity-75" : ""
      }`}
    >
      {/* Left: Checkbox + Remove + Thumbnail + Info */}
      <div className="flex items-start gap-2.5 sm:gap-3 flex-1 min-w-0">
        <div className="flex flex-col items-center gap-1.5 shrink-0 -ml-2">
          <label className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-surface-muted transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={item.checked && !isInactive}
              disabled={isInactive}
              onChange={() => onToggleCheck(item.cartKey)}
              aria-label={`Chọn tour ${item.name}`}
              className="w-4 h-4 accent-client-primary rounded cursor-pointer disabled:cursor-not-allowed"
            />
          </label>
          <button
            type="button"
            onClick={() => onRemoveItem(item.cartKey)}
            title="Xóa khỏi giỏ"
            aria-label={`Xóa ${item.name}`}
            className="w-11 h-11 flex items-center justify-center rounded-lg text-ink-muted hover:text-status-danger hover:bg-status-danger-bg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <Link
          href={`/tours/${item.slug}`}
          className="relative w-[108px] sm:w-[136px] aspect-[16/10] rounded-[8px] overflow-hidden shrink-0 bg-surface-muted"
        >
          <SmartImage
            src={item.avatar}
            alt={item.name}
            targetWidth={360}
            quality={82}
            priority
            sizes="150px"
            className="object-cover"
          />
        </Link>

        <div className="min-w-0 flex-1 space-y-1">
          <Link
            href={`/tours/${item.slug}`}
            className="text-[15px] font-bold text-ink hover:text-client-primary transition-colors line-clamp-2 leading-snug"
          >
            {item.name}
          </Link>
          {isInactive && (
            <span className="inline-block px-2 py-0.5 rounded-full bg-status-danger-bg border border-status-danger-border text-status-danger text-[11px] font-semibold">
              Tour tạm ngừng nhận đặt
            </span>
          )}
          <p className="text-[12px] text-ink-muted">
            Mã Tour:{" "}
            <strong className="text-ink tabular-nums">{item.code}</strong>
            {item.departureCode && (
              <span className="ml-2 text-client-primary font-semibold tabular-nums">
                • Lịch: {item.departureCode}
              </span>
            )}
          </p>
          <p className="text-[12px] text-ink-muted">
            Ngày Khởi Hành:{" "}
            <strong className="text-ink tabular-nums">
              {formatDateVN(item.departureDate)}
            </strong>
          </p>
          <p className="text-[12px] text-ink-muted">
            Khởi Hành Tại:{" "}
            <strong className="text-ink">{item.departureLocation}</strong>
          </p>
          {(item.airline || item.flightOut) && (
            <p className="text-[12px] text-client-primary flex items-center gap-1.5 font-medium">
              <Plane className="w-3.5 h-3.5 shrink-0" />
              <span>
                {item.airline}
                {item.flightOut
                  ? ` (${item.flightOut}${
                      item.flightBack ? ` / ${item.flightBack}` : ""
                    })`
                  : ""}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Right: Quantities + Single Room Surcharge */}
      <div className="lg:w-[355px] shrink-0 space-y-2.5 pl-0">
        <p className="text-[12px] font-semibold text-ink-muted">
          Số Lượng Hành Khách &amp; Dịch Vụ
        </p>

        {tierRows.map((row) => {
          const atMin = isInactive || row.qty <= row.minQty;
          const atMax = isInactive || row.totalUsed >= row.stock;
          return (
            <div
              key={row.tier}
              className="flex flex-wrap items-center justify-between gap-2 text-[13px]"
            >
              <span className="text-ink w-[84px] shrink-0">{row.label}</span>

              <div className="flex items-center border border-strong rounded-[8px] overflow-hidden shrink-0">
                <button
                  type="button"
                  aria-label={`Giảm số lượng ${row.name}`}
                  aria-disabled={atMin}
                  onClick={() => handleDecrease(row, atMin)}
                  className={`w-9 h-9 flex items-center justify-center transition-colors ${
                    atMin
                      ? "text-ink-muted opacity-50 cursor-not-allowed bg-surface-page"
                      : "hover:bg-surface-muted text-ink"
                  }`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center text-[13px] font-bold text-ink tabular-nums shrink-0">
                  {row.qty}
                </span>
                <button
                  type="button"
                  aria-label={`Tăng số lượng ${row.name}`}
                  aria-disabled={atMax}
                  onClick={() => handleIncrease(row, atMax)}
                  className={`w-9 h-9 flex items-center justify-center transition-colors ${
                    atMax
                      ? "text-ink-muted opacity-40 cursor-not-allowed bg-surface-page"
                      : "hover:bg-surface-muted text-ink"
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="min-w-[96px] text-right font-semibold text-ink-muted text-[12px] tabular-nums shrink-0">
                {row.qty} x{" "}
                <span className="text-client-accent font-bold">
                  {row.price.toLocaleString("vi-VN")}
                </span>
              </div>
            </div>
          );
        })}

        {/* Single Room Surcharge Stepper */}
        {singleUnitPrice > 0 && item.quantityAdult > 0 && (
          <div className="pt-2 mt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span
              className="text-ink w-[84px] shrink-0 inline-flex items-center gap-1"
              title="Phụ thu ở phòng riêng (tối đa bằng số người lớn)"
            >
              <BedDouble className="w-3.5 h-3.5 text-client-primary shrink-0" />
              <span>Phòng đơn</span>
            </span>

            <div className="flex items-center border border-strong rounded-[8px] overflow-hidden shrink-0">
              <button
                type="button"
                aria-label="Giảm số phòng đơn"
                disabled={isInactive || singleCount <= 0}
                onClick={() =>
                  onUpdateSingleRoomCount(item.cartKey, singleCount - 1)
                }
                className={`w-9 h-9 flex items-center justify-center transition-colors ${
                  isInactive || singleCount <= 0
                    ? "text-ink-muted opacity-50 cursor-not-allowed bg-surface-page"
                    : "hover:bg-surface-muted text-ink"
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-8 text-center text-[13px] font-bold text-ink tabular-nums shrink-0">
                {singleCount}
              </span>
              <button
                type="button"
                aria-label="Tăng số phòng đơn"
                disabled={isInactive || singleCount >= item.quantityAdult}
                onClick={() =>
                  onUpdateSingleRoomCount(item.cartKey, singleCount + 1)
                }
                className={`w-9 h-9 flex items-center justify-center transition-colors ${
                  isInactive || singleCount >= item.quantityAdult
                    ? "text-ink-muted opacity-40 cursor-not-allowed bg-surface-page"
                    : "hover:bg-surface-muted text-ink"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="min-w-[96px] text-right font-semibold text-ink-muted text-[12px] tabular-nums shrink-0">
              {singleCount} x{" "}
              <span className="text-client-primary font-bold">
                {singleUnitPrice.toLocaleString("vi-VN")}
              </span>
            </div>
          </div>
        )}

        {qtyHint && (
          <p
            role="status"
            className="text-[11.5px] text-status-warn bg-status-warn-bg border border-status-warn-border rounded-[8px] px-2.5 py-1.5 font-medium"
          >
            {qtyHint}
          </p>
        )}
      </div>
    </div>
  );
}
