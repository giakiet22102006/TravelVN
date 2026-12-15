import type {
  CartItem,
  CartValidatedDeparture,
  CartValidatedTour,
} from "./cartTypes";

export const CART_STORAGE_KEY = "travelvn_cart_v1";

export function clamp(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function buildCartKey(
  tourId: string,
  departureLocation: string,
  departureId?: string | null
): string {
  return departureId
    ? `${tourId}__dep:${departureId}`
    : `${tourId}__${departureLocation.trim() || "Hà Nội"}`;
}

export function getStockBucketKey(item: {
  tourId: string;
  departureId?: string | null;
}): string {
  return item.departureId ? `dep:${item.departureId}` : `tour:${item.tourId}`;
}

export function loadInitialCartItems(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const primary =
        parsed.find((item: CartItem) => item?.checked) ?? parsed[0];
      return primary ? [{ ...primary, checked: true }] : [];
    }
  } catch {
    // Ignore corrupt storage data and start fresh
  }
  return [];
}

export function persistCartItems(items: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota exceeded errors
  }
}

export function calculateCheckedSubTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => {
    if (!item.checked || item.active === false) return sum;
    const singleSurchargeTotal =
      (item.singleRoomCount || 0) * (item.singleRoomSurcharge || 0);
    return (
      sum +
      item.quantityAdult * item.priceNewAdult +
      item.quantityChild * item.priceNewChild +
      item.quantityBaby * item.priceNewBaby +
      singleSurchargeTotal
    );
  }, 0);
}

export function applyQuantityUpdate(
  prev: CartItem[],
  cartKey: string,
  tier: "adult" | "child" | "baby",
  quantity: number
): CartItem[] {
  const target = prev.find((i) => i.cartKey === cartKey);
  if (!target || target.active === false) return prev;
  const targetBucket = getStockBucketKey(target);
  const otherUsed = prev.reduce((sum, item) => {
    if (
      item.cartKey === cartKey ||
      getStockBucketKey(item) !== targetBucket
    ) {
      return sum;
    }
    if (tier === "adult") return sum + item.quantityAdult;
    if (tier === "child") return sum + item.quantityChild;
    return sum + item.quantityBaby;
  }, 0);

  return prev.map((item) => {
    if (item.cartKey !== cartKey) return item;
    if (tier === "adult") {
      const maxAdult = Math.max(0, item.stockAdult - otherUsed);
      const minAdult = maxAdult > 0 ? 1 : 0;
      const nextAdult = clamp(quantity, minAdult, maxAdult);
      return {
        ...item,
        quantityAdult: nextAdult,
        singleRoomCount: clamp(item.singleRoomCount ?? 0, 0, nextAdult),
      };
    }
    if (tier === "child") {
      const maxChild = Math.max(0, item.stockChild - otherUsed);
      const minChild =
        item.quantityAdult === 0 && item.quantityBaby === 0 && maxChild > 0
          ? 1
          : 0;
      return { ...item, quantityChild: clamp(quantity, minChild, maxChild) };
    }
    const maxBaby = Math.max(0, item.stockBaby - otherUsed);
    const minBaby =
      item.quantityAdult === 0 && item.quantityChild === 0 && maxBaby > 0
        ? 1
        : 0;
    return { ...item, quantityBaby: clamp(quantity, minBaby, maxBaby) };
  });
}

function pushUniqueNotice(
  seen: Set<string>,
  notices: string[],
  key: string,
  message: string
) {
  if (!seen.has(key)) {
    seen.add(key);
    notices.push(message);
  }
}

function resolveNextDepMeta(
  item: CartItem,
  depLive: CartValidatedDeparture | undefined
) {
  return {
    departureCode: depLive ? depLive.code : (item.departureCode ?? null),
    airline: depLive ? depLive.airline : (item.airline ?? null),
    flightOut: depLive ? depLive.flightOut : (item.flightOut ?? null),
    flightBack: depLive ? depLive.flightBack : (item.flightBack ?? null),
    departureDate: depLive ? depLive.departureDate : item.departureDate,
    departureLocation: depLive
      ? depLive.departureLocation
      : item.departureLocation,
  };
}

function hasCartMetaChanged(
  item: CartItem,
  live: CartValidatedTour | CartValidatedDeparture,
  depMeta: ReturnType<typeof resolveNextDepMeta>
): boolean {
  const coreChanged =
    live.slug !== item.slug ||
    live.name !== item.name ||
    (live.avatar ?? null) !== item.avatar ||
    live.stockAdult !== item.stockAdult ||
    live.stockChild !== item.stockChild ||
    live.stockBaby !== item.stockBaby ||
    item.active === false;

  if (coreChanged) return true;

  return (
    depMeta.departureCode !== (item.departureCode ?? null) ||
    depMeta.airline !== (item.airline ?? null) ||
    depMeta.flightOut !== (item.flightOut ?? null) ||
    depMeta.flightBack !== (item.flightBack ?? null) ||
    depMeta.departureDate !== item.departureDate ||
    depMeta.departureLocation !== item.departureLocation
  );
}

export function buildValidatedIdMap<T extends { id: string }>(
  raw: unknown
): Map<string, T> {
  const map = new Map<string, T>();
  if (!Array.isArray(raw)) return map;
  for (const entry of raw as T[]) {
    if (entry && typeof entry.id === "string") {
      map.set(entry.id, entry);
    }
  }
  return map;
}

function allocateBucketStock(
  item: CartItem,
  live: CartValidatedTour | CartValidatedDeparture,
  bucketKey: string,
  remainingByBucket: Map<string, { adult: number; child: number; baby: number }>
) {
  let rem = remainingByBucket.get(bucketKey);
  if (!rem) {
    rem = {
      adult: Math.max(0, live.stockAdult),
      child: Math.max(0, live.stockChild),
      baby: Math.max(0, live.stockBaby),
    };
    remainingByBucket.set(bucketKey, rem);
  }

  const nextAdult = clamp(item.quantityAdult, 0, rem.adult);
  const nextChild = clamp(item.quantityChild, 0, rem.child);
  const nextBaby = clamp(item.quantityBaby, 0, rem.baby);
  rem.adult -= nextAdult;
  rem.child -= nextChild;
  rem.baby -= nextBaby;

  const liveSurcharge =
    live.singleRoomSurcharge ?? item.singleRoomSurcharge ?? 0;
  const nextSingleRoom = clamp(item.singleRoomCount ?? 0, 0, nextAdult);

  const priceChanged =
    live.priceNewAdult !== item.priceNewAdult ||
    live.priceNewChild !== item.priceNewChild ||
    live.priceNewBaby !== item.priceNewBaby ||
    liveSurcharge !== (item.singleRoomSurcharge ?? 0);

  const qtyAdjusted =
    nextAdult !== item.quantityAdult ||
    nextChild !== item.quantityChild ||
    nextBaby !== item.quantityBaby ||
    nextSingleRoom !== (item.singleRoomCount ?? 0);

  return {
    nextAdult,
    nextChild,
    nextBaby,
    liveSurcharge,
    nextSingleRoom,
    priceChanged,
    qtyAdjusted,
  };
}

export function reconcileCartItems(
  prev: CartItem[],
  tourMap: Map<string, CartValidatedTour>,
  departureMap: Map<string, CartValidatedDeparture>
): { items: CartItem[]; changed: boolean; notices: string[] } {
  const notices: string[] = [];
  const seenNoticeKeys = new Set<string>();
  let changed = false;

  const remainingByBucket = new Map<
    string,
    { adult: number; child: number; baby: number }
  >();

  const nextItems = prev.map((item) => {
    const depLive = item.departureId
      ? departureMap.get(item.departureId)
      : undefined;
    const tourLive = tourMap.get(item.tourId);
    const live = depLive ?? (item.departureId ? undefined : tourLive);

    if (!live || !live.active) {
      if (item.active !== false || item.checked) changed = true;
      pushUniqueNotice(
        seenNoticeKeys,
        notices,
        `inactive:${getStockBucketKey(item)}`,
        `Tour "${item.name}" hiện đã ngừng nhận đặt hoặc tạm ẩn nên đã được bỏ chọn.`
      );
      return {
        ...item,
        active: false,
        checked: false,
        stockAdult: 0,
        stockChild: 0,
        stockBaby: 0,
      };
    }

    const bucketKey = getStockBucketKey(item);
    const alloc = allocateBucketStock(item, live, bucketKey, remainingByBucket);

    if (alloc.priceChanged) {
      changed = true;
      pushUniqueNotice(
        seenNoticeKeys,
        notices,
        `price:${bucketKey}`,
        `Giá tour "${live.name}" vừa được cập nhật theo bảng giá mới nhất.`
      );
    }

    if (alloc.qtyAdjusted) {
      changed = true;
      pushUniqueNotice(
        seenNoticeKeys,
        notices,
        `stock:${bucketKey}`,
        `Số chỗ còn lại của tour "${live.name}" đã thay đổi, số lượng hành khách trong giỏ đã được tự động điều chỉnh.`
      );
    }

    const depMeta = resolveNextDepMeta(item, depLive);
    if (hasCartMetaChanged(item, live, depMeta)) {
      changed = true;
    }

    const {
      nextAdult,
      nextChild,
      nextBaby,
      liveSurcharge,
      nextSingleRoom,
    } = alloc;
    const hasPassengers = nextAdult + nextChild + nextBaby > 0;

    return {
      ...item,
      slug: live.slug,
      name: live.name,
      avatar: live.avatar ?? item.avatar,
      departureCode: depMeta.departureCode,
      airline: depMeta.airline,
      flightOut: depMeta.flightOut,
      flightBack: depMeta.flightBack,
      departureDate: depMeta.departureDate,
      departureLocation: depMeta.departureLocation,
      priceNewAdult: live.priceNewAdult,
      priceNewChild: live.priceNewChild,
      priceNewBaby: live.priceNewBaby,
      singleRoomCount: nextSingleRoom,
      singleRoomSurcharge: liveSurcharge,
      stockAdult: live.stockAdult,
      stockChild: live.stockChild,
      stockBaby: live.stockBaby,
      quantityAdult: nextAdult,
      quantityChild: nextChild,
      quantityBaby: nextBaby,
      active: true,
      checked: hasPassengers ? item.checked : false,
    };
  });

  return { items: nextItems, changed, notices };
}
