"use client";

import React from "react";
import { BookUser, Users } from "lucide-react";
import type { OrderPassengerInput, SavedTravelerItem } from "@/types/ota";
import type { PassengerSlotMeta } from "./types";

interface PassengerDetailsSectionProps {
  passengerSlots: PassengerSlotMeta[];
  passengers: OrderPassengerInput[];
  fullName: string;
  passengerError?: string;
  isAuthenticated: boolean;
  savedTravelers: SavedTravelerItem[];
  saveTravelers: boolean;
  onSaveTravelersChange: (checked: boolean) => void;
  slotQuickFillHints: Record<string, string>;
  onUpdatePassengerField: (
    index: number,
    field: keyof OrderPassengerInput,
    value: string
  ) => void;
  onQuickFillFirstPassenger: () => void;
  onQuickFillSlotFromTraveler: (
    slotIndex: number,
    slot: PassengerSlotMeta,
    traveler: SavedTravelerItem
  ) => void;
}

export function PassengerDetailsSection({
  passengerSlots,
  passengers,
  fullName,
  passengerError,
  isAuthenticated,
  savedTravelers,
  saveTravelers,
  onSaveTravelersChange,
  slotQuickFillHints,
  onUpdatePassengerField,
  onQuickFillFirstPassenger,
  onQuickFillSlotFromTraveler,
}: PassengerDetailsSectionProps) {
  return (
    <div className="pt-4 border-t border-subtle space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-ink flex items-center gap-2">
          <Users className="w-5 h-5 text-client-primary" />
          <span>Danh sách hành khách ({passengerSlots.length} khách)</span>
        </h2>
        {fullName.trim() && passengerSlots.length > 0 && (
          <button
            type="button"
            onClick={onQuickFillFirstPassenger}
            className="px-3.5 py-1.5 rounded-[8px] border border-client-border bg-client-soft text-client-primary hover:bg-client-border/40 text-[12.5px] font-semibold transition-colors"
          >
            Lấy thông tin người đặt làm Hành khách 1
          </button>
        )}
      </div>

      {passengerError && (
        <div
          role="alert"
          className="p-3 rounded-[8px] bg-status-danger-bg border border-status-danger-border text-status-danger text-[13px] font-medium"
        >
          {passengerError}
        </div>
      )}

      <div className="space-y-3.5">
        {passengerSlots.map((slot, idx) => {
          const p = passengers[idx] || {
            fullName: "",
            gender: "MALE" as const,
            birthDate: "",
            tier: slot.tier,
            documentNumber: "",
          };
          return (
            <div
              key={slot.key}
              className="rounded-[12px] border border-subtle bg-surface-page p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span className="font-bold text-ink">
                  Hành khách {idx + 1} —{" "}
                  <span className="text-client-primary">{slot.tierLabel}</span>
                </span>
                <span className="text-[12px] text-ink-muted truncate max-w-[320px]">
                  {slot.tourName}
                </span>
              </div>

              {isAuthenticated && savedTravelers.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[12px] font-semibold text-client-primary flex items-center gap-1.5">
                    <BookUser className="w-3.5 h-3.5 shrink-0" />
                    <span>Chọn nhanh từ Sổ hành khách:</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {savedTravelers.map((traveler) => {
                      const isMatched =
                        p.fullName.trim() === traveler.fullName.trim() &&
                        p.birthDate === traveler.birthDate;
                      return (
                        <button
                          key={traveler.id}
                          type="button"
                          onClick={() =>
                            onQuickFillSlotFromTraveler(idx, slot, traveler)
                          }
                          className={`px-2.5 py-1 rounded-full border text-[12px] font-medium transition-colors ${
                            isMatched
                              ? "bg-client-soft border-client-primary text-client-primary font-semibold"
                              : "bg-white border-strong text-ink hover:border-client-primary hover:text-client-primary"
                          }`}
                        >
                          {traveler.fullName}
                          {traveler.relationship
                            ? ` (${traveler.relationship})`
                            : ""}
                        </button>
                      );
                    })}
                  </div>
                  {slotQuickFillHints[slot.key] && (
                    <p className="text-[11.5px] text-status-warn bg-status-warn-bg border border-status-warn-border rounded-[8px] px-2.5 py-1.5 font-medium">
                      {slotQuickFillHints[slot.key]}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-[12px] font-medium text-ink-muted mb-1">
                    Họ và tên <span className="text-status-danger">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={p.fullName}
                    onChange={(e) =>
                      onUpdatePassengerField(idx, "fullName", e.target.value)
                    }
                    placeholder="Họ tên theo CCCD / Hộ chiếu"
                    className="w-full h-[40px] px-3 rounded-[8px] border border-strong bg-white text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-ink-muted mb-1">
                    Giới tính <span className="text-status-danger">*</span>
                  </label>
                  <select
                    value={p.gender}
                    onChange={(e) =>
                      onUpdatePassengerField(idx, "gender", e.target.value)
                    }
                    className="w-full h-[40px] px-3 rounded-[8px] border border-strong bg-white text-[13.5px] text-ink focus:outline-none focus:border-client-primary"
                  >
                    <option value="MALE">Nam</option>
                    <option value="FEMALE">Nữ</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-ink-muted mb-1">
                    Ngày sinh <span className="text-status-danger">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={p.birthDate}
                    onChange={(e) =>
                      onUpdatePassengerField(idx, "birthDate", e.target.value)
                    }
                    className="w-full h-[40px] px-3 rounded-[8px] border border-strong bg-white text-[13.5px] text-ink tabular-nums focus:outline-none focus:border-client-primary"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <label className="block text-[12px] font-medium text-ink-muted mb-1">
                    CCCD / Hộ chiếu (không bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={p.documentNumber || ""}
                    onChange={(e) =>
                      onUpdatePassengerField(
                        idx,
                        "documentNumber",
                        e.target.value
                      )
                    }
                    placeholder="Nhập số CCCD hoặc số hộ chiếu (nếu có)"
                    className="w-full h-[40px] px-3 rounded-[8px] border border-strong bg-white text-[13.5px] text-ink tabular-nums focus:outline-none focus:border-client-primary"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isAuthenticated && (
        <label className="flex items-start gap-2.5 rounded-[10px] border border-client-border bg-client-soft/50 px-3.5 py-3 text-[13px] text-ink cursor-pointer select-none">
          <input
            type="checkbox"
            checked={saveTravelers}
            onChange={(e) => onSaveTravelersChange(e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-client-primary rounded shrink-0"
          />
          <span>
            <strong className="text-client-primary">
              Lưu hành khách mới vào Sổ hành khách cho lần đặt sau
            </strong>
            <span className="block text-[12px] text-ink-muted mt-0.5">
              Lưu tự động họ tên, giới tính, ngày sinh và giấy tờ tùy thân để
              chọn nhanh trong các lần đặt tour tiếp theo.
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
