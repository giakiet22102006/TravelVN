"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CartEmptyState } from "@/components/client/cart/CartEmptyState";
import { CartItemsList } from "@/components/client/cart/CartItemsList";
import { CheckoutStepper } from "@/components/client/cart/CheckoutStepper";
import { CouponLoyaltyPanel } from "@/components/client/cart/CouponLoyaltyPanel";
import { CustomerInfoForm } from "@/components/client/cart/CustomerInfoForm";
import { OrderConfirmationView } from "@/components/client/cart/OrderConfirmationView";
import {
  CartPriceSummary,
  CompactOrderSummary,
} from "@/components/client/cart/OrderSummaryCard";
import { PassengerDetailsSection } from "@/components/client/cart/PassengerDetailsSection";
import { PaymentSection } from "@/components/client/cart/PaymentSection";
import { useCartCheckout } from "@/components/client/cart/useCartCheckout";

const CARD_STYLE = { boxShadow: "0 4px 16px rgba(22,34,41,0.04)" };

export default function CheckoutPage() {
  const c = useCartCheckout();

  if (c.createdOrder) {
    return (
      <OrderConfirmationView
        order={c.createdOrder}
        fallbackEmail={c.email}
        isAuthenticated={Boolean(c.currentUser)}
        countdownMs={c.countdownMs}
        sandboxEnabled={c.sandboxEnabled}
        simulatingSandbox={c.simulatingSandbox}
        sandboxNotice={c.sandboxNotice}
        onSimulateSandboxPayment={c.handleSimulateSandboxPayment}
        claimToken={c.claimToken}
        claimSuccess={c.claimSuccess}
        quickRegPassword={c.quickRegPassword}
        onQuickRegPasswordChange={c.handleQuickRegPasswordChange}
        quickRegLoading={c.quickRegLoading}
        quickRegError={c.quickRegError}
        quickRegConflict={c.quickRegConflict}
        onSubmitQuickRegister={c.handleQuickRegisterClaim}
      />
    );
  }

  const goBackTo = (target: 1 | 2) => {
    c.setSubmitError(null);
    c.setStep(target);
  };

  return (
    <div className="max-w-[980px] mx-auto px-4 py-6 sm:py-10 space-y-6">
      {c.hydrated && c.items.length > 0 && (
        <CheckoutStepper step={c.step} onSelectStep={c.setStep} />
      )}

      {!c.hydrated || c.items.length === 0 ? (
        <CartEmptyState hydrated={c.hydrated} />
      ) : (
        <>
          {c.step === 1 && (
            <section
              className="bg-white rounded-[16px] border border-subtle p-5 sm:p-7 space-y-5"
              style={CARD_STYLE}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-subtle">
                <h1 className="text-[20px] sm:text-[24px] font-bold text-ink">
                  1. Chuyến Đi &amp; Ưu Đãi
                </h1>
                <Link
                  href="/tours"
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-client-primary hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Chọn tour khác</span>
                </Link>
              </div>

              <CartItemsList
                items={c.items}
                syncNotices={c.syncNotices}
                onDismissSyncNotices={() => c.setSyncNotices([])}
                onRemoveItem={c.removeItem}
                onUpdateQuantity={c.updateQuantity}
                onUpdateSingleRoomCount={c.updateSingleRoomCount}
              />

              <div className="pt-5 border-t border-subtle flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <CouponLoyaltyPanel
                  couponInput={c.couponInput}
                  onCouponInputChange={c.setCouponInput}
                  appliedCoupon={c.appliedCoupon}
                  couponFeedback={c.couponFeedback}
                  activeCouponList={c.activeCouponList}
                  couponContext={c.couponContext}
                  onApplyCoupon={c.handleApplyCoupon}
                  onClearCoupon={c.clearCoupon}
                  onSelectCouponCard={c.handleSelectCouponCard}
                  isAuthenticated={Boolean(c.currentUser)}
                  availablePoints={c.availablePoints}
                  maxRedeemablePoints={c.maxRedeemablePoints}
                  effectiveRedeemPoints={c.effectiveRedeemPoints}
                  pointsDiscount={c.pointsDiscount}
                  usePoints={c.usePoints}
                  onToggleUsePoints={c.handleToggleUsePoints}
                  onRedeemPointsChange={c.setRedeemPointsInput}
                />
                <CartPriceSummary
                  checkedSubTotal={c.checkedSubTotal}
                  discount={c.discount}
                  pointsDiscount={c.pointsDiscount}
                  effectiveRedeemPoints={c.effectiveRedeemPoints}
                  finalTotal={c.finalTotal}
                />
              </div>

              {c.submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[8px] bg-status-danger-bg border border-status-danger-border text-status-danger text-[13px] font-medium"
                >
                  {c.submitError}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={c.handleProceedToStep2}
                  disabled={c.checkedItems.length === 0}
                  className="w-full sm:w-auto px-7 h-[46px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-50 text-white font-bold text-[14.5px] inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <span>Tiếp tục: Nhập thông tin hành khách</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {c.step === 2 && (
            <section
              className="bg-white rounded-[16px] border border-subtle p-5 sm:p-7 space-y-6"
              style={CARD_STYLE}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-subtle">
                <h1 className="text-[20px] sm:text-[24px] font-bold text-ink">
                  2. Hành Khách &amp; Thông Tin Liên Hệ
                </h1>
                <button
                  type="button"
                  onClick={() => goBackTo(1)}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-client-primary hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại chuyến đi</span>
                </button>
              </div>

              <CustomerInfoForm
                fullName={c.fullName}
                onFullNameChange={c.setFullName}
                phone={c.phone}
                onPhoneChange={c.setPhone}
                email={c.email}
                onEmailChange={c.setEmail}
                note={c.note}
                onNoteChange={c.setNote}
                requestVatInvoice={c.requestVatInvoice}
                onRequestVatInvoiceChange={c.setRequestVatInvoice}
                vatInvoice={c.vatInvoice}
                onVatInvoiceChange={c.updateVatInvoiceField}
                fieldErrors={c.fieldErrors}
                onClearFieldError={c.clearFieldError}
                fullNameInputRef={c.fullNameInputRef}
                phoneInputRef={c.phoneInputRef}
                emailInputRef={c.emailInputRef}
              />

              <PassengerDetailsSection
                passengerSlots={c.passengerSlots}
                passengers={c.passengers}
                fullName={c.fullName}
                passengerError={c.fieldErrors.passengers}
                isAuthenticated={Boolean(c.currentUser)}
                savedTravelers={c.savedTravelers}
                saveTravelers={c.saveTravelers}
                onSaveTravelersChange={c.setSaveTravelers}
                slotQuickFillHints={c.slotQuickFillHints}
                onUpdatePassengerField={c.updatePassengerField}
                onQuickFillFirstPassenger={c.quickFillFirstPassenger}
                onQuickFillSlotFromTraveler={c.quickFillSlotFromTraveler}
              />

              {c.submitError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[8px] bg-status-danger-bg border border-status-danger-border text-status-danger text-[13px] font-medium"
                >
                  {c.submitError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => goBackTo(1)}
                  className="px-5 h-[44px] rounded-[10px] border border-strong text-ink hover:border-client-primary hover:text-client-primary font-semibold text-[14px] inline-flex items-center gap-2 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Quay lại</span>
                </button>
                <button
                  type="button"
                  onClick={c.handleProceedToStep3}
                  className="w-full sm:w-auto px-7 h-[46px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white font-bold text-[14.5px] inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <span>Tiếp tục: Chọn thanh toán</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )}

          {c.step === 3 && (
            <form
              noValidate
              onSubmit={c.handleCheckoutSubmit}
              className="bg-white rounded-[16px] border border-subtle p-5 sm:p-7 space-y-6"
              style={CARD_STYLE}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-subtle">
                <h1 className="text-[20px] sm:text-[24px] font-bold text-ink">
                  3. Thanh Toán &amp; Xác Nhận Đơn Hàng
                </h1>
                <button
                  type="button"
                  onClick={() => goBackTo(2)}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-client-primary hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Sửa thông tin hành khách</span>
                </button>
              </div>

              <CompactOrderSummary
                fullName={c.fullName}
                phone={c.phone}
                email={c.email}
                passengerCount={c.passengerSlots.length}
                checkedItems={c.checkedItems}
                checkedSubTotal={c.checkedSubTotal}
                appliedCoupon={c.appliedCoupon}
                discount={c.discount}
                pointsDiscount={c.pointsDiscount}
                effectiveRedeemPoints={c.effectiveRedeemPoints}
                finalTotal={c.finalTotal}
              />

              <PaymentSection
                paymentMethod={c.paymentMethod}
                onPaymentMethodChange={c.setPaymentMethod}
                finalTotal={c.finalTotal}
                agreedTerms={c.agreedTerms}
                onAgreedTermsChange={(checked) => {
                  c.setAgreedTerms(checked);
                  c.clearFieldError("agreedTerms");
                }}
                agreedTermsError={c.fieldErrors.agreedTerms}
                submitError={c.submitError}
                submitting={c.submitting}
                hasCheckedItems={c.checkedItems.length > 0}
                onBackToStep2={() => goBackTo(2)}
              />
            </form>
          )}
        </>
      )}
    </div>
  );
}
