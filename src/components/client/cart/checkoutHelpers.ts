import type { CartItem } from "@/components/client/CartContext";
import type { OrderPassengerInput } from "@/types/ota";
import {
  TIER_LABELS,
  type CheckoutFieldErrors,
  type PassengerSlotMeta,
} from "./types";

export function buildPassengerSlots(
  checkedItems: CartItem[]
): PassengerSlotMeta[] {
  const slots: PassengerSlotMeta[] = [];
  let runningIndex = 0;

  for (const item of checkedItems) {
    const tiers: Array<{ tier: OrderPassengerInput["tier"]; count: number }> = [
      { tier: "ADULT", count: item.quantityAdult },
      { tier: "CHILD", count: item.quantityChild },
      { tier: "BABY", count: item.quantityBaby },
    ];
    for (const t of tiers) {
      for (let i = 0; i < t.count; i++) {
        slots.push({
          key: `${item.cartKey}-${t.tier}-${i}`,
          tourName: item.name,
          tier: t.tier,
          tierLabel: `${TIER_LABELS[t.tier]} ${i + 1}`,
          slotIndex: runningIndex++,
        });
      }
    }
  }

  return slots;
}

export function validateContactAndPassengers(
  fullName: string,
  phone: string,
  email: string,
  passengers: OrderPassengerInput[]
): CheckoutFieldErrors {
  const nextErrors: CheckoutFieldErrors = {};
  const trimmedName = fullName.trim();
  const trimmedPhone = phone.trim();
  const trimmedEmail = email.trim();
  const normalizedPhone = trimmedPhone.replace(/[\s.-]/g, "");

  if (!trimmedName) {
    nextErrors.fullName = "Vui lòng nhập họ và tên người đặt.";
  } else if (trimmedName.length < 2 || trimmedName.length > 100) {
    nextErrors.fullName = "Họ và tên phải từ 2 đến 100 ký tự.";
  }

  if (!trimmedPhone) {
    nextErrors.phone = "Vui lòng nhập số điện thoại liên hệ.";
  } else if (!/^(\+84|0)[0-9]{8,10}$/.test(normalizedPhone)) {
    nextErrors.phone = "Số điện thoại không hợp lệ (ví dụ: 0912345678).";
  }

  if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    nextErrors.email =
      "Vui lòng nhập email hợp lệ để nhận e-Voucher và hóa đơn.";
  }

  for (let i = 0; i < passengers.length; i++) {
    const p = passengers[i];
    if (!p.fullName.trim() || p.fullName.trim().length < 2) {
      nextErrors.passengers = `Vui lòng nhập đầy đủ họ tên cho Hành khách ${i + 1}.`;
      break;
    }
    if (!p.birthDate) {
      nextErrors.passengers = `Vui lòng chọn ngày sinh cho Hành khách ${i + 1}.`;
      break;
    }
  }

  return nextErrors;
}
