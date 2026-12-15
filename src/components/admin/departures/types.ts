export interface DepartureHubRow {
  id: string;
  tourId: string;
  code: string;
  departureDate: string;
  returnDate: string | null;
  departureLocation: string;
  airline: string | null;
  flightOut: string | null;
  flightBack: string | null;
  hotelStar: number;
  priceNewAdult: number;
  priceAdult: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  status: "ACTIVE" | "INACTIVE";
  soldSeats: number;
  heldSeats: number;
  remainingSeats: number;
  totalCapacity: number;
  fillRate: number;
  totalSingleRooms: number;
  orderCount: number;
  tour: {
    id: string;
    code: string;
    name: string;
    slug: string;
    durationDays: number;
  };
}

export interface ManifestPassengerRow {
  stt: number;
  orderCode: string;
  paymentStatusLabel: string;
  passengerName: string;
  tierLabel: string;
  genderLabel: string;
  birthDate: string;
  documentNumber: string;
  singleRoomCount: number;
  contactName: string;
  contactPhone: string;
  note: string;
}

export interface ManifestPayload {
  departure: {
    id: string;
    code: string;
    departureDate: string;
    returnDate: string | null;
    departureLocation: string;
    airline: string | null;
    flightOut: string | null;
    flightBack: string | null;
    tourName: string;
    tourCode: string;
  };
  totalPassengers: number;
  rows: ManifestPassengerRow[];
}
