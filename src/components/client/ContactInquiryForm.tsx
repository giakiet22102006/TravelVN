"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, PhoneCall, Send } from "lucide-react";

type InquiryKind = "TOUR_INQUIRY" | "CALLBACK";

interface ContactInquiryFormProps {
  defaultType?: InquiryKind;
  tourId?: string;
  tourName?: string;
  defaultDepartureDate?: string;
  compact?: boolean;
  onSuccess?: () => void;
}

export function ContactInquiryForm({
  defaultType = "TOUR_INQUIRY",
  tourId,
  tourName,
  defaultDepartureDate = "",
  compact = false,
  onSuccess,
}: ContactInquiryFormProps) {
  const [type, setType] = useState<InquiryKind>(defaultType);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [departureDate, setDepartureDate] = useState(defaultDepartureDate);
  const [guestCount, setGuestCount] = useState("2");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/client/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          tourId,
          tourName,
          departureDate: departureDate.trim() || undefined,
          guestCount: guestCount ? Number(guestCount) : undefined,
          message: message.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          kind: "error",
          text: data.message || "Không thể gửi yêu cầu, vui lòng thử lại.",
        });
        return;
      }

      setFeedback({
        kind: "success",
        text: data.message || "Đã gửi yêu cầu tư vấn thành công!",
      });
      setFullName("");
      setPhone("");
      setEmail("");
      setMessage("");
      onSuccess?.();
    } catch {
      setFeedback({
        kind: "error",
        text: "Lỗi kết nối máy chủ, vui lòng thử lại sau.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 p-1 rounded-[10px] bg-surface-muted border border-border-subtle">
        {[
          { value: "TOUR_INQUIRY" as const, label: "Tư vấn hành trình" },
          { value: "CALLBACK" as const, label: "Yêu cầu gọi lại" },
        ].map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setType(tab.value)}
            className={`h-9 rounded-[8px] text-[13px] font-semibold transition-colors ${
              type === tab.value
                ? "bg-white text-client-primary shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {tourName && (
        <div className="px-3.5 py-2.5 rounded-[10px] bg-client-soft border border-client-border text-[12.5px] text-client-primary font-semibold">
          Tour quan tâm: {tourName}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-[12.5px] font-semibold text-ink mb-1">
            Họ và tên <span className="text-status-danger">*</span>
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn A"
            className="w-full h-[42px] px-3 rounded-[9px] border border-border-strong text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
          />
        </div>

        <div>
          <label className="block text-[12.5px] font-semibold text-ink mb-1">
            Số điện thoại <span className="text-status-danger">*</span>
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0912345678"
            className="w-full h-[42px] px-3 rounded-[9px] border border-border-strong text-[13.5px] text-ink tabular-nums focus:outline-none focus:border-client-primary"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="sm:col-span-1">
          <label className="block text-[12.5px] font-semibold text-ink mb-1">
            Email (tùy chọn)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@example.com"
            className="w-full h-[42px] px-3 rounded-[9px] border border-border-strong text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
          />
        </div>

        <div>
          <label className="block text-[12.5px] font-semibold text-ink mb-1">
            Ngày dự kiến đi
          </label>
          <input
            type="text"
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            placeholder="VD: 15/06/2026"
            className="w-full h-[42px] px-3 rounded-[9px] border border-border-strong text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
          />
        </div>

        <div>
          <label className="block text-[12.5px] font-semibold text-ink mb-1">
            Số lượng khách
          </label>
          <input
            type="number"
            min={1}
            max={500}
            value={guestCount}
            onChange={(e) => setGuestCount(e.target.value)}
            className="w-full h-[42px] px-3 rounded-[9px] border border-border-strong text-[13.5px] text-ink tabular-nums focus:outline-none focus:border-client-primary"
          />
        </div>
      </div>

      <div>
        <label className="block text-[12.5px] font-semibold text-ink mb-1">
          Nhu cầu / lời nhắn thêm
        </label>
        <textarea
          rows={compact ? 3 : 4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Chia sẻ lịch trình mong muốn, tour đoàn công ty, yêu cầu khách sạn hoặc khung giờ thuận tiện nghe máy..."
          className="w-full p-3 rounded-[9px] border border-border-strong text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
        />
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-3 rounded-[9px] text-[13px] font-medium flex items-center gap-2 ${
            feedback.kind === "success"
              ? "bg-status-success-bg border border-status-success-border text-status-success"
              : "bg-status-danger-bg border border-status-danger-border text-status-danger"
          }`}
        >
          {feedback.kind === "success" && (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full h-[44px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-60 text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
      >
        {submitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : type === "CALLBACK" ? (
          <PhoneCall className="w-4 h-4" />
        ) : (
          <Send className="w-4 h-4" />
        )}
        <span>
          {submitting
            ? "Đang gửi yêu cầu..."
            : type === "CALLBACK"
              ? "Gửi Yêu Cầu Gọi Lại"
              : "Gửi Yêu Cầu Tư Vấn"}
        </span>
      </button>
    </form>
  );
}
