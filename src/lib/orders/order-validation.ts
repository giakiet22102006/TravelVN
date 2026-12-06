import { PaymentMethod } from "@prisma/client";
import type { OrderPassengerInput } from "@/types/ota";
import {
  OrderValidationError,
  type OrderRequestItem,
  type ValidatedOrderInput,
  type VatInvoiceInput,
} from "@/lib/orders/order-errors";

const VALID_PAYMENT_METHODS = new Set<string>([
  PaymentMethod.CASH,
  PaymentMethod.BANK_TRANSFER,
]);

function resolvePaymentMethod(rawMethod: unknown): PaymentMethod {
  const normalized = String(rawMethod || PaymentMethod.CASH)
    .trim()
    .toUpperCase();
  if (normalized === PaymentMethod.MOMO) {
    throw new OrderValidationError(
      "Phương thức Ví MoMo hiện tạm ngừng hỗ trợ, vui lòng chọn Chuyển khoản VietQR hoặc Tiền mặt",
      400
    );
  }
  return VALID_PAYMENT_METHODS.has(normalized)
    ? (normalized as PaymentMethod)
    : PaymentMethod.CASH;
}

const VALID_GENDERS = new Set(["MALE", "FEMALE", "OTHER"]);
const VALID_TIERS = new Set(["ADULT", "CHILD", "BABY"]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(\+84|0)[0-9]{8,10}$/;
const TAX_CODE_REGEX = /^[0-9]{10}(-[0-9]{3})?$/;

export function validateVatInvoice(raw: unknown): VatInvoiceInput | null {
  if (raw === undefined || raw === null || raw === false) {
    return null;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new OrderValidationError("Thông tin xuất hóa đơn GTGT không hợp lệ", 400);
  }

  const input = raw as Record<string, unknown>;
  if (input.enabled === false) {
    return null;
  }

  const companyName = String(input.companyName || "").trim();
  const taxCode = String(input.taxCode || "").trim();
  const companyAddress = String(input.companyAddress || "").trim();
  const invoiceEmail = String(input.invoiceEmail || "").trim();

  if (companyName.length < 2 || companyName.length > 200) {
    throw new OrderValidationError(
      "Tên công ty xuất hóa đơn phải từ 2 đến 200 ký tự",
      400
    );
  }
  if (!TAX_CODE_REGEX.test(taxCode)) {
    throw new OrderValidationError(
      "Mã số thuế không hợp lệ (gồm 10 chữ số hoặc 10 chữ số kèm -XXX)",
      400
    );
  }
  if (companyAddress.length < 5 || companyAddress.length > 300) {
    throw new OrderValidationError(
      "Địa chỉ công ty xuất hóa đơn phải từ 5 đến 300 ký tự",
      400
    );
  }
  if (!invoiceEmail || !EMAIL_REGEX.test(invoiceEmail)) {
    throw new OrderValidationError(
      "Email nhận hóa đơn điện tử không hợp lệ",
      400
    );
  }

  return { companyName, taxCode, companyAddress, invoiceEmail };
}

export function parseNonNegativeInt(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export function isValidCalendarBirthDate(birthDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return false;
  const [year, month, day] = birthDate.split("-").map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  const matchesCalendar =
    utcCheck.getUTCFullYear() === year &&
    utcCheck.getUTCMonth() === month - 1 &&
    utcCheck.getUTCDate() === day;

  if (!matchesCalendar) return false;

  const todayVN = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  return birthDate <= todayVN;
}

export function sanitizePassenger(
  raw: unknown,
  indexLabel: string
): OrderPassengerInput {
  if (!raw || typeof raw !== "object") {
    throw new OrderValidationError(`Thông tin ${indexLabel} không hợp lệ`);
  }

  const p = raw as Record<string, unknown>;
  const fullName = String(p.fullName || "")
    .trim()
    .replace(/\s+/g, " ");
  const gender = String(p.gender || "").toUpperCase();
  const birthDate = String(p.birthDate || "").trim();
  const tier = String(p.tier || "").toUpperCase();
  const documentNumber = p.documentNumber
    ? String(p.documentNumber).trim().slice(0, 50)
    : undefined;

  if (fullName.length < 2 || fullName.length > 100) {
    throw new OrderValidationError(
      `Họ tên của ${indexLabel} phải từ 2 đến 100 ký tự`
    );
  }
  if (!VALID_GENDERS.has(gender)) {
    throw new OrderValidationError(`Giới tính của ${indexLabel} không hợp lệ`);
  }
  if (!birthDate) {
    throw new OrderValidationError(
      `Vui lòng nhập ngày sinh cho ${indexLabel}`
    );
  }
  if (!isValidCalendarBirthDate(birthDate)) {
    throw new OrderValidationError(
      `Ngày sinh của ${indexLabel} không hợp lệ (định dạng YYYY-MM-DD)`
    );
  }
  if (!VALID_TIERS.has(tier)) {
    throw new OrderValidationError(`Hạng vé của ${indexLabel} không hợp lệ`);
  }

  return {
    fullName,
    gender: gender as OrderPassengerInput["gender"],
    birthDate,
    tier: tier as OrderPassengerInput["tier"],
    ...(documentNumber ? { documentNumber } : {}),
  };
}

function parseRedeemPoints(rawValue: unknown): number {
  if (rawValue === undefined || rawValue === null) {
    return 0;
  }

  if (
    typeof rawValue !== "number" ||
    !Number.isSafeInteger(rawValue) ||
    rawValue < 0
  ) {
    throw new OrderValidationError("Số điểm quy đổi phải là số nguyên không âm");
  }

  return rawValue === 0 ? 0 : rawValue;
}

function validateContactAndTerms(params: {
  fullName: string;
  phone: string;
  email: string;
  agreedTerms: boolean;
}): void {
  const { fullName, phone, email, agreedTerms } = params;

  if (!fullName) {
    throw new OrderValidationError("Vui lòng nhập họ và tên khách hàng");
  }
  if (fullName.length < 2 || fullName.length > 100) {
    throw new OrderValidationError("Họ và tên phải từ 2 đến 100 ký tự");
  }

  const normalizedPhone = phone.replace(/[\s.-]/g, "");
  if (!PHONE_REGEX.test(normalizedPhone)) {
    throw new OrderValidationError(
      "Số điện thoại không hợp lệ (ví dụ: 0912345678)"
    );
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new OrderValidationError(
      "Vui lòng nhập địa chỉ email hợp lệ để nhận e-Voucher"
    );
  }

  if (!agreedTerms) {
    throw new OrderValidationError(
      "Vui lòng xác nhận đồng ý với Điều khoản đặt tour và Chính sách hoàn hủy"
    );
  }
}

function validateItemsAndPassengers(
  itemsInput: OrderRequestItem[],
  rawPassengers: unknown[]
): OrderPassengerInput[] {
  if (itemsInput.length === 0) {
    throw new OrderValidationError(
      "Giỏ hàng đang trống, vui lòng chọn ít nhất 1 tour"
    );
  }
  if (itemsInput.length > 20) {
    throw new OrderValidationError("Mỗi đơn hàng tối đa 20 tour");
  }

  const totalRequestedPassengers = itemsInput.reduce(
    (sum, item) =>
      sum +
      parseNonNegativeInt(item.quantityAdult) +
      parseNonNegativeInt(item.quantityChild) +
      parseNonNegativeInt(item.quantityBaby),
    0
  );

  if (totalRequestedPassengers <= 0) {
    throw new OrderValidationError("Mỗi tour đặt phải có ít nhất 1 hành khách");
  }

  if (rawPassengers.length !== totalRequestedPassengers) {
    throw new OrderValidationError(
      `Vui lòng nhập đầy đủ thông tin cho cả ${totalRequestedPassengers} hành khách`
    );
  }

  return rawPassengers.map((p, idx) =>
    sanitizePassenger(p, `Hành khách ${idx + 1}`)
  );
}

export function parseAndValidateOrderRequest(
  body: Record<string, unknown>
): ValidatedOrderInput {
  const fullName = String(body.fullName || "").trim();
  const phone = String(body.phone || "").trim();
  const email = String(body.email || "").trim();
  const agreedTerms = body.agreedTerms === true;
  const note = body.note ? String(body.note).trim() : null;
  const couponRaw = String(body.couponCode || "");
  const itemsInput: OrderRequestItem[] = Array.isArray(body.items)
    ? (body.items as OrderRequestItem[])
    : [];
  const rawPassengers: unknown[] = Array.isArray(body.passengers)
    ? body.passengers
    : [];
  const saveTravelers = body.saveTravelers === true;

  const requestedRedeemPoints = parseRedeemPoints(body.redeemPoints);
  validateContactAndTerms({ fullName, phone, email, agreedTerms });
  const validatedPassengers = validateItemsAndPassengers(
    itemsInput,
    rawPassengers
  );
  const paymentMethod = resolvePaymentMethod(body.paymentMethod);
  const vatInvoice = validateVatInvoice(body.vatInvoice);

  return {
    fullName,
    phone,
    email,
    note,
    couponRaw,
    paymentMethod,
    itemsInput,
    validatedPassengers,
    saveTravelers,
    requestedRedeemPoints,
    vatInvoice,
  };
}
