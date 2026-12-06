"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/client/CartContext";
import { useClientMeta } from "@/components/client/ClientLayoutShell";
import type { VatInvoiceInput } from "@/lib/orders/order-errors";
import { validateContactAndPassengers } from "./checkoutHelpers";
import type {
  CheckoutFieldErrors,
  CheckoutStep,
  CreatedOrderResponse,
  PaymentMethodType,
} from "./types";
import { useCartCouponAndLoyalty } from "./useCartCouponAndLoyalty";
import { useMemberCheckoutMeta } from "./useMemberCheckoutMeta";
import { useOrderClaim } from "./useOrderClaim";
import { usePassengerManifest } from "./usePassengerManifest";
import { usePaymentStatusPolling } from "./usePaymentStatusPolling";

export function useCartCheckout() {
  const {
    items,
    hydrated,
    updateQuantity,
    updateSingleRoomCount,
    toggleCheck,
    toggleAll,
    removeItem,
    clearCheckedItems,
    refreshCartFromServer,
    checkedSubTotal,
  } = useCart();
  const { currentUser, setCurrentUser, refreshUser } = useClientMeta();

  const [step, setStep] = useState<CheckoutStep>(1);
  const [syncNotices, setSyncNotices] = useState<string[]>([]);
  const didSyncRef = useRef(false);

  const { paidOrderCount, loyaltyLoaded, savedTravelers } =
    useMemberCheckoutMeta(currentUser?.id);

  useEffect(() => {
    if (!hydrated || didSyncRef.current) return;
    didSyncRef.current = true;
    if (items.length === 0) return;
    let cancelled = false;
    void refreshCartFromServer().then((res) => {
      if (!cancelled && res.notices.length > 0) {
        setSyncNotices(res.notices);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hydrated, items.length, refreshCartFromServer]);

  const itemTourIds = useMemo(() => items.map((i) => i.tourId), [items]);

  const couponAndLoyalty = useCartCouponAndLoyalty({
    hydrated,
    checkedSubTotal,
    currentUser,
    paidOrderCount,
    loyaltyLoaded,
    tourIds: itemTourIds,
  });

  // Contact, VAT & Payment state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [requestVatInvoice, setRequestVatInvoice] = useState(false);
  const [vatInvoice, setVatInvoice] = useState<VatInvoiceInput>({
    companyName: "",
    taxCode: "",
    companyAddress: "",
    invoiceEmail: "",
  });
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodType>("BANK_TRANSFER");
  const [agreedTerms, setAgreedTerms] = useState(false);

  const updateVatInvoiceField = useCallback(
    (field: keyof VatInvoiceInput, value: string) => {
      setVatInvoice((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const fullNameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!currentUser) return;
    setFullName((prev) => prev || currentUser.fullName || "");
    setPhone((prev) => prev || currentUser.phone || "");
    setEmail((prev) => prev || currentUser.email || "");
  }, [currentUser]);

  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] =
    useState<CreatedOrderResponse | null>(null);
  const refreshedPaidOrderRef = useRef<string | null>(null);

  const polling = usePaymentStatusPolling({
    createdOrder,
    setCreatedOrder,
    currentUserId: currentUser?.id,
    refreshUser,
    refreshedPaidOrderRef,
  });

  const claim = useOrderClaim({
    createdOrder,
    setCurrentUser,
    refreshedPaidOrderRef,
  });

  const checkedItems = useMemo(
    () => items.filter((item) => item.checked && item.active !== false),
    [items]
  );

  const selectableItems = useMemo(
    () => items.filter((item) => item.active !== false),
    [items]
  );

  const allChecked =
    selectableItems.length > 0 &&
    checkedItems.length === selectableItems.length;

  const clearFieldError = useCallback((field: keyof CheckoutFieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev
    );
  }, []);

  const clearPassengerError = useCallback(() => {
    clearFieldError("passengers");
  }, [clearFieldError]);

  const manifest = usePassengerManifest({
    checkedItems,
    currentUserId: currentUser?.id,
    fullName,
    onClearPassengerError: clearPassengerError,
  });

  function handleProceedToStep2() {
    setSubmitError(null);
    if (checkedItems.length === 0) {
      setSubmitError("Vui lòng chọn ít nhất 1 tour trong giỏ hàng để đặt.");
      return;
    }
    const invalidPassengers = checkedItems.some(
      (i) => i.quantityAdult + i.quantityChild + i.quantityBaby <= 0
    );
    if (invalidPassengers) {
      setSubmitError("Mỗi tour được chọn phải có ít nhất 1 hành khách.");
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function validateStep2(): boolean {
    const nextErrors = validateContactAndPassengers(
      fullName,
      phone,
      email,
      manifest.passengers
    );

    if (requestVatInvoice) {
      const companyName = vatInvoice.companyName.trim();
      const taxCode = vatInvoice.taxCode.trim();
      const companyAddress = vatInvoice.companyAddress.trim();
      const invoiceEmail = vatInvoice.invoiceEmail.trim();
      if (companyName.length < 2) {
        nextErrors.vatInvoice = "Vui lòng nhập tên công ty hợp lệ (tối thiểu 2 ký tự).";
      } else if (!/^[0-9]{10}(-[0-9]{3})?$/.test(taxCode)) {
        nextErrors.vatInvoice =
          "Mã số thuế không hợp lệ (gồm 10 số hoặc định dạng 10 số-3 số).";
      } else if (companyAddress.length < 5) {
        nextErrors.vatInvoice = "Vui lòng nhập đầy đủ địa chỉ đăng ký kinh doanh.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invoiceEmail)) {
        nextErrors.vatInvoice = "Email nhận hóa đơn điện tử không hợp lệ.";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSubmitError("Vui lòng kiểm tra lại thông tin liên hệ và hành khách.");
      const targetEl = nextErrors.fullName
        ? fullNameInputRef.current
        : nextErrors.phone
          ? phoneInputRef.current
          : nextErrors.email
            ? emailInputRef.current
            : null;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
        targetEl.focus({ preventScroll: true });
      }
      return false;
    }

    setFieldErrors({});
    setSubmitError(null);
    return true;
  }

  function handleProceedToStep3() {
    if (validateStep2()) {
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!validateStep2()) {
      setStep(2);
      return;
    }

    if (!agreedTerms) {
      setFieldErrors((prev) => ({
        ...prev,
        agreedTerms:
          "Vui lòng đồng ý với Điều khoản đặt tour và Chính sách hoàn hủy.",
      }));
      setSubmitError(
        "Vui lòng xác nhận đồng ý với Điều khoản đặt tour trước khi hoàn tất."
      );
      return;
    }

    if (checkedItems.length === 0) {
      setSubmitError("Vui lòng chọn ít nhất 1 tour trong giỏ hàng để đặt.");
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const redeemedOnSubmit =
        currentUser && couponAndLoyalty.effectiveRedeemPoints > 0
          ? couponAndLoyalty.effectiveRedeemPoints
          : 0;
      const res = await fetch("/api/client/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          agreedTerms: true,
          note: note.trim() || undefined,
          couponCode: couponAndLoyalty.appliedCoupon || undefined,
          paymentMethod,
          ...(requestVatInvoice
            ? {
                vatInvoice: {
                  companyName: vatInvoice.companyName.trim(),
                  taxCode: vatInvoice.taxCode.trim(),
                  companyAddress: vatInvoice.companyAddress.trim(),
                  invoiceEmail: vatInvoice.invoiceEmail.trim().toLowerCase(),
                },
              }
            : {}),
          ...(redeemedOnSubmit > 0 ? { redeemPoints: redeemedOnSubmit } : {}),
          ...(currentUser ? { saveTravelers: manifest.saveTravelers } : {}),
          passengers: manifest.passengers.map((p, idx) => ({
            fullName: p.fullName.trim(),
            gender: p.gender,
            birthDate: p.birthDate,
            tier: manifest.passengerSlots[idx]?.tier || p.tier,
            documentNumber: p.documentNumber?.trim() || undefined,
          })),
          items: checkedItems.map((i) => ({
            tourId: i.tourId,
            departureId: i.departureId || undefined,
            departureLocation: i.departureLocation,
            quantityAdult: i.quantityAdult,
            quantityChild: i.quantityChild,
            quantityBaby: i.quantityBaby,
            singleRoomCount: i.singleRoomCount || 0,
          })),
        }),
      });

      const data = (await res.json()) as {
        message?: string;
        claimToken?: unknown;
        order?: CreatedOrderResponse;
      };
      if (!res.ok || !data.order) {
        setSubmitError(
          data.message || "Không thể tạo đơn hàng, vui lòng thử lại."
        );
        return;
      }

      const returnedClaimToken =
        typeof data.claimToken === "string" && data.claimToken.trim()
          ? data.claimToken.trim()
          : null;
      claim.initClaimForOrder(returnedClaimToken);
      refreshedPaidOrderRef.current = null;
      setCreatedOrder(data.order);
      clearCheckedItems();
      couponAndLoyalty.clearCoupon();
      couponAndLoyalty.resetPointsRedemption();
      if (
        currentUser &&
        ((data.order.pointsRedeemed ?? 0) > 0 || redeemedOnSubmit > 0)
      ) {
        void refreshUser();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setSubmitError("Không thể kết nối máy chủ, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  return {
    items,
    hydrated,
    checkedSubTotal,
    checkedItems,
    selectableItems,
    allChecked,
    updateQuantity,
    updateSingleRoomCount,
    toggleCheck,
    toggleAll,
    removeItem,
    currentUser,
    step,
    setStep,
    syncNotices,
    setSyncNotices,
    savedTravelers,
    ...manifest,
    ...couponAndLoyalty,
    fullName,
    setFullName,
    phone,
    setPhone,
    email,
    setEmail,
    note,
    setNote,
    requestVatInvoice,
    setRequestVatInvoice,
    vatInvoice,
    updateVatInvoiceField,
    paymentMethod,
    setPaymentMethod,
    agreedTerms,
    setAgreedTerms,
    fullNameInputRef,
    phoneInputRef,
    emailInputRef,
    fieldErrors,
    clearFieldError,
    submitting,
    submitError,
    setSubmitError,
    handleProceedToStep2,
    handleProceedToStep3,
    handleCheckoutSubmit,
    createdOrder,
    ...claim,
    ...polling,
  };
}
