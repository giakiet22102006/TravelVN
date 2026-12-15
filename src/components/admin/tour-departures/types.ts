export interface DepartureItem {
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
  priceAdult: number;
  priceChild: number;
  priceBaby: number;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  singleRoomSurcharge: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface DepartureFormState {
  code: string;
  departureDate: string;
  returnDate: string;
  departureLocation: string;
  airline: string;
  flightOut: string;
  flightBack: string;
  hotelStar: number;
  priceAdult: number;
  priceChild: number;
  priceBaby: number;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  singleRoomSurcharge: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  status: "ACTIVE" | "INACTIVE";
}

export const LOCATION_CHOICES = [
  "Hà Nội",
  "Đà Nẵng",
  "Nha Trang",
  "Hồ Chí Minh",
  "Phú Quốc",
  "Sapa",
];

export const DEFAULT_DEPARTURE_FORM: DepartureFormState = {
  code: "",
  departureDate: "",
  returnDate: "",
  departureLocation: "Hà Nội",
  airline: "",
  flightOut: "",
  flightBack: "",
  hotelStar: 4,
  priceAdult: 0,
  priceChild: 0,
  priceBaby: 0,
  priceNewAdult: 0,
  priceNewChild: 0,
  priceNewBaby: 0,
  singleRoomSurcharge: 500000,
  stockAdult: 20,
  stockChild: 10,
  stockBaby: 5,
  status: "ACTIVE",
};

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function departureItemToFormState(
  dep: DepartureItem
): DepartureFormState {
  return {
    code: dep.code,
    departureDate: toDateInputValue(dep.departureDate),
    returnDate: toDateInputValue(dep.returnDate),
    departureLocation: dep.departureLocation,
    airline: dep.airline || "",
    flightOut: dep.flightOut || "",
    flightBack: dep.flightBack || "",
    hotelStar: dep.hotelStar,
    priceAdult: dep.priceAdult,
    priceChild: dep.priceChild,
    priceBaby: dep.priceBaby,
    priceNewAdult: dep.priceNewAdult,
    priceNewChild: dep.priceNewChild,
    priceNewBaby: dep.priceNewBaby,
    singleRoomSurcharge: dep.singleRoomSurcharge,
    stockAdult: dep.stockAdult,
    stockChild: dep.stockChild,
    stockBaby: dep.stockBaby,
    status: dep.status,
  };
}
