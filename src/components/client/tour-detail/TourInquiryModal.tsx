"use client";

import React, { useEffect } from "react";
import { PhoneCall, X } from "lucide-react";
import { ContactInquiryForm } from "@/components/client/ContactInquiryForm";
import { formatDateVN } from "@/lib/format";

interface TourInquiryModalProps {
  open: boolean;
  onClose: () => void;
  tourId: string;
  tourName: string;
  departureDate?: Date | string | null;
}

export function TourInquiryModal({
  open,
  onClose,
  tourId,
  tourName,
  departureDate,
}: TourInquiryModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formattedDate = departureDate ? formatDateVN(departureDate) : "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tư vấn tour & yêu cầu gọi lại"
        className="relative z-10 w-full max-w-[560px] max-h-[90vh] overflow-y-auto bg-white rounded-[16px] border border-border-subtle shadow-2xl p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-border-subtle">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-[10px] bg-client-soft border border-client-border text-client-primary flex items-center justify-center shrink-0">
              <PhoneCall className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                Tư vấn tour này / Yêu cầu gọi lại
              </h2>
              <p className="text-[12px] text-ink-muted">
                Chuyên viên VN.TRAVEL sẽ liên hệ tư vấn miễn phí
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại tư vấn"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ContactInquiryForm
          defaultType="TOUR_INQUIRY"
          tourId={tourId}
          tourName={tourName}
          defaultDepartureDate={formattedDate}
          compact
        />
      </div>
    </div>
  );
}
