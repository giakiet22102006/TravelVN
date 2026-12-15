export interface CartItem {
  cartKey: string;
  tourId: string;
  slug: string;
  code: string;
  name: string;
  avatar: string | null;
  departureId?: string | null;
  departureCode?: string | null;
  airline?: string | null;
  flightOut?: string | null;
  flightBack?: string | null;
  departureDate: string | null;
  departureLocation: string;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  singleRoomCount?: number;
  singleRoomSurcharge?: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  quantityAdult: number;
  quantityChild: number;
  quantityBaby: number;
  checked: boolean;
  active?: boolean;
}

export interface CartValidatedTour {
  id: string;
  slug: string;
  name: string;
  avatar: string | null;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  singleRoomSurcharge?: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  active: boolean;
}

export interface CartValidatedDeparture {
  id: string;
  tourId: string;
  code: string;
  slug: string;
  name: string;
  avatar: string | null;
  departureDate: string | null;
  departureLocation: string;
  airline: string | null;
  flightOut: string | null;
  flightBack: string | null;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  singleRoomSurcharge: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  active: boolean;
}

export interface CartRefreshResult {
  changed: boolean;
  notices: string[];
}

export type AddToCartPayload = Omit<CartItem, "cartKey" | "checked"> & {
  checked?: boolean;
};

export interface CartContextValue {
  items: CartItem[];
  hydrated: boolean;
  addItem: (payload: AddToCartPayload) => boolean;
  updateQuantity: (
    cartKey: string,
    tier: "adult" | "child" | "baby",
    quantity: number
  ) => void;
  updateSingleRoomCount: (cartKey: string, count: number) => void;
  toggleCheck: (cartKey: string, checked?: boolean) => void;
  toggleAll: (checked: boolean) => void;
  removeItem: (cartKey: string) => void;
  clearCheckedItems: () => void;
  refreshCartFromServer: () => Promise<CartRefreshResult>;
  totalItemCount: number;
  checkedSubTotal: number;
}
