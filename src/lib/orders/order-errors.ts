import type { PaymentMethod } from "@prisma/client";
import type { OrderPassengerInput } from "@/types/ota";

export interface OrderRequestItem {
  tourId: string;
  departureId?: string | null;
  departureLocation?: string;
  quantityAdult?: number;
  quantityChild?: number;
  quantityBaby?: number;
  singleRoomCount?: number;
  passengers?: OrderPassengerInput[];
}

export interface ValidatedOrderInput {
  fullName: string;
  phone: string;
  email: string;
  note: string | null;
  couponRaw: string;
  paymentMethod: PaymentMethod;
  itemsInput: OrderRequestItem[];
  validatedPassengers: OrderPassengerInput[];
  saveTravelers: boolean;
  requestedRedeemPoints: number;
}

export class OrderValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "OrderValidationError";
    this.status = status;
  }
}
