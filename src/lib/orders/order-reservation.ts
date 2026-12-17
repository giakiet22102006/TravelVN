import { Prisma, RecordStatus, type Tour } from "@prisma/client";
import { reserveOrderItemStock } from "@/lib/order-holds";
import type { OrderPassengerInput } from "@/types/ota";
import { OrderValidationError, type OrderRequestItem } from "@/lib/orders/order-errors";
import { parseNonNegativeInt, sanitizePassenger } from "@/lib/orders/order-validation";

interface ItemQuantities {
  quantityAdult: number;
  quantityChild: number;
  quantityBaby: number;
  singleRoomCount: number;
}

interface ReservedLineResult {
  lineTotal: number;
  snapshotItem: Prisma.OrderItemCreateWithoutOrderInput;
}

export interface ReservedOrderItemsResult {
  subTotal: number;
  snapshotItems: Prisma.OrderItemCreateWithoutOrderInput[];
  allOrderPassengers: OrderPassengerInput[];
}

function getStartOfTodayUtc(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function resolveItemPassengers(
  item: OrderRequestItem,
  itemPassengerCount: number,
  validatedPassengers: OrderPassengerInput[],
  passengerOffset: number
): OrderPassengerInput[] {
  if (Array.isArray(item.passengers) && item.passengers.length === itemPassengerCount) {
    return item.passengers.map((p, idx) => sanitizePassenger(p, `Hành khách ${idx + 1}`));
  }

  return validatedPassengers.slice(passengerOffset, passengerOffset + itemPassengerCount);
}

function computeLineTotal(
  quantities: ItemQuantities,
  unitAdult: number,
  unitChild: number,
  unitBaby: number,
  surchargeUnit: number
): number {
  return (
    quantities.quantityAdult * unitAdult +
    quantities.quantityChild * unitChild +
    quantities.quantityBaby * unitBaby +
    quantities.singleRoomCount * surchargeUnit
  );
}

async function reserveDepartureItem(
  tx: Prisma.TransactionClient,
  tour: Tour,
  departureId: string,
  quantities: ItemQuantities,
  itemPassengers: OrderPassengerInput[]
): Promise<ReservedLineResult> {
  const dep = await tx.tourDeparture.findFirst({
    where: {
      id: departureId,
      tourId: tour.id,
      status: RecordStatus.ACTIVE,
    },
  });

  if (!dep) {
    throw new OrderValidationError(
      `Lịch khởi hành đã chọn cho tour "${tour.name}" không tồn tại hoặc đã ngừng nhận khách`,
      404
    );
  }

  const startOfToday = getStartOfTodayUtc();
  if (dep.departureDate < startOfToday) {
    throw new OrderValidationError(
      `Lịch khởi hành ${dep.code} của tour "${tour.name}" đã qua ngày khởi hành, vui lòng chọn ngày khác`,
      400
    );
  }

  if (
    quantities.quantityAdult > dep.stockAdult ||
    quantities.quantityChild > dep.stockChild ||
    quantities.quantityBaby > dep.stockBaby
  ) {
    throw new OrderValidationError(
      `Lịch khởi hành ${dep.code} của tour "${tour.name}" không đủ số chỗ còn lại (Người lớn: ${dep.stockAdult}, Trẻ em: ${dep.stockChild}, Em bé: ${dep.stockBaby})`,
      409
    );
  }

  const reserved = await reserveOrderItemStock(tx, {
    tourId: tour.id,
    departureId: dep.id,
    quantityAdult: quantities.quantityAdult,
    quantityChild: quantities.quantityChild,
    quantityBaby: quantities.quantityBaby,
  });

  if (!reserved) {
    throw new OrderValidationError(
      `Lịch khởi hành ${dep.code} của tour "${tour.name}" vừa hết chỗ khi bạn thao tác, vui lòng kiểm tra lại số lượng`,
      409
    );
  }

  const unitAdult = dep.priceNewAdult > 0 ? dep.priceNewAdult : dep.priceAdult;
  const unitChild = dep.priceNewChild > 0 ? dep.priceNewChild : dep.priceChild;
  const unitBaby = dep.priceNewBaby > 0 ? dep.priceNewBaby : dep.priceBaby;
  const surchargeUnit = dep.singleRoomSurcharge;

  return {
    lineTotal: computeLineTotal(quantities, unitAdult, unitChild, unitBaby, surchargeUnit),
    snapshotItem: {
      tour: { connect: { id: tour.id } },
      departure: { connect: { id: dep.id } },
      departureCode: dep.code,
      airline: dep.airline,
      flightOut: dep.flightOut,
      flightBack: dep.flightBack,
      name: tour.name,
      avatar: tour.avatar,
      departureDate: dep.departureDate,
      departureLocation: dep.departureLocation,
      quantityAdult: quantities.quantityAdult,
      priceNewAdult: unitAdult,
      quantityChild: quantities.quantityChild,
      priceNewChild: unitChild,
      quantityBaby: quantities.quantityBaby,
      priceNewBaby: unitBaby,
      singleRoomCount: quantities.singleRoomCount,
      singleRoomSurcharge: surchargeUnit,
      passengers: itemPassengers as unknown as Prisma.InputJsonValue,
    },
  };
}

async function reserveTourItem(
  tx: Prisma.TransactionClient,
  tour: Tour,
  item: OrderRequestItem,
  quantities: ItemQuantities,
  itemPassengers: OrderPassengerInput[]
): Promise<ReservedLineResult> {
  const startOfToday = getStartOfTodayUtc();
  if (tour.departureDate && tour.departureDate < startOfToday) {
    throw new OrderValidationError(
      `Tour "${tour.name}" đã qua ngày khởi hành, vui lòng chọn ngày khác`,
      400
    );
  }

  if (
    quantities.quantityAdult > tour.stockAdult ||
    quantities.quantityChild > tour.stockChild ||
    quantities.quantityBaby > tour.stockBaby
  ) {
    throw new OrderValidationError(
      `Tour "${tour.name}" không đủ số chỗ còn lại (Người lớn: ${tour.stockAdult}, Trẻ em: ${tour.stockChild}, Em bé: ${tour.stockBaby})`,
      409
    );
  }

  const reserved = await reserveOrderItemStock(tx, {
    tourId: tour.id,
    departureId: null,
    quantityAdult: quantities.quantityAdult,
    quantityChild: quantities.quantityChild,
    quantityBaby: quantities.quantityBaby,
  });

  if (!reserved) {
    throw new OrderValidationError(
      `Tour "${tour.name}" vừa hết chỗ khi bạn thao tác, vui lòng kiểm tra lại số lượng`,
      409
    );
  }

  const unitAdult = tour.priceNewAdult > 0 ? tour.priceNewAdult : tour.priceAdult;
  const unitChild = tour.priceNewChild > 0 ? tour.priceNewChild : tour.priceChild;
  const unitBaby = tour.priceNewBaby > 0 ? tour.priceNewBaby : tour.priceBaby;
  const surchargeUnit = tour.singleRoomSurcharge;

  const locations = Array.isArray(tour.locations) ? (tour.locations as string[]) : [];
  const departureLocation = String(item.departureLocation || "").trim() || locations[0] || "Hà Nội";

  return {
    lineTotal: computeLineTotal(quantities, unitAdult, unitChild, unitBaby, surchargeUnit),
    snapshotItem: {
      tour: { connect: { id: tour.id } },
      departureCode: null,
      airline: null,
      flightOut: null,
      flightBack: null,
      name: tour.name,
      avatar: tour.avatar,
      departureDate: tour.departureDate,
      departureLocation,
      quantityAdult: quantities.quantityAdult,
      priceNewAdult: unitAdult,
      quantityChild: quantities.quantityChild,
      priceNewChild: unitChild,
      quantityBaby: quantities.quantityBaby,
      priceNewBaby: unitBaby,
      singleRoomCount: quantities.singleRoomCount,
      singleRoomSurcharge: surchargeUnit,
      passengers: itemPassengers as unknown as Prisma.InputJsonValue,
    },
  };
}

export async function reserveAndSnapshotOrderItems(
  tx: Prisma.TransactionClient,
  itemsInput: OrderRequestItem[],
  validatedPassengers: OrderPassengerInput[]
): Promise<ReservedOrderItemsResult> {
  let subTotal = 0;
  let passengerOffset = 0;
  const snapshotItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
  const allOrderPassengers: OrderPassengerInput[] = [];

  for (const item of itemsInput) {
    const tourId = String(item.tourId || "").trim();
    if (!tourId) {
      throw new OrderValidationError("Thiếu thông tin tour trong giỏ hàng");
    }

    const quantityAdult = parseNonNegativeInt(item.quantityAdult);
    const quantityChild = parseNonNegativeInt(item.quantityChild);
    const quantityBaby = parseNonNegativeInt(item.quantityBaby);
    const itemPassengerCount = quantityAdult + quantityChild + quantityBaby;

    if (itemPassengerCount <= 0) {
      throw new OrderValidationError("Mỗi tour đặt phải có ít nhất 1 hành khách");
    }

    const quantities: ItemQuantities = {
      quantityAdult,
      quantityChild,
      quantityBaby,
      singleRoomCount: Math.min(quantityAdult, parseNonNegativeInt(item.singleRoomCount)),
    };

    const itemPassengers = resolveItemPassengers(
      item,
      itemPassengerCount,
      validatedPassengers,
      passengerOffset
    );
    passengerOffset += itemPassengerCount;
    allOrderPassengers.push(...itemPassengers);

    const tour = await tx.tour.findFirst({
      where: {
        id: tourId,
        deleted: false,
        status: RecordStatus.ACTIVE,
        category: { deleted: false, status: RecordStatus.ACTIVE },
      },
    });

    if (!tour) {
      throw new OrderValidationError(
        "Một tour trong giỏ hàng không tồn tại hoặc đã ngừng nhận khách",
        404
      );
    }

    const departureId = item.departureId ? String(item.departureId).trim() : null;

    let lineResult: ReservedLineResult;
    if (departureId) {
      lineResult = await reserveDepartureItem(tx, tour, departureId, quantities, itemPassengers);
    } else {
      // Block departure stock bypass via departureId: null when tour has active fixed departures
      const activeDep = await tx.tourDeparture.findFirst({
        where: { tourId: tour.id, status: RecordStatus.ACTIVE },
        select: { id: true },
      });
      if (activeDep) {
        throw new OrderValidationError(
          `Tour "${tour.name}" có lịch khởi hành cố định, vui lòng chọn ngày khởi hành cụ thể`,
          400
        );
      }
      lineResult = await reserveTourItem(tx, tour, item, quantities, itemPassengers);
    }

    subTotal += lineResult.lineTotal;
    snapshotItems.push(lineResult.snapshotItem);
  }

  return { subTotal, snapshotItems, allOrderPassengers };
}
