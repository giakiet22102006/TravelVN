"use client";

import React from "react";
import type { ScheduleItem } from "./types";

interface TourItinerarySectionProps {
  schedulesList: ScheduleItem[];
  activeDay: number;
  onSelectDay: (day: number) => void;
}

export function TourItinerarySection({
  schedulesList,
  activeDay,
  onSelectDay,
}: TourItinerarySectionProps) {
  return (
    <div className="bg-white rounded-[14px] p-5 sm:p-6 border border-border-subtle shadow-sm">
      <h2 className="text-[20px] font-bold text-ink mb-5">Lịch Trình Tour</h2>

      {schedulesList.length === 0 ? (
        <p className="text-[14px] text-ink-muted">
          Lịch trình chi tiết đang được cập nhật.
        </p>
      ) : (
        <div className="relative pl-5 border-l-2 border-client-border space-y-6">
          {schedulesList.map((sch, idx) => {
            const dayNum = idx + 1;
            const isDayActive = activeDay === dayNum;
            return (
              <div key={idx} className="relative">
                <span
                  className={`absolute -left-[27px] top-1.5 w-3.5 h-3.5 rounded-full transition-colors ${
                    isDayActive
                      ? "bg-client-accent ring-4 ring-client-accent/20"
                      : "bg-client-primary ring-4 ring-client-primary/15"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => onSelectDay(dayNum)}
                  className={`inline-block text-left text-[13px] font-semibold px-3.5 py-1.5 rounded-[8px] mb-2.5 transition-colors ${
                    isDayActive
                      ? "bg-client-accent text-white shadow-sm"
                      : "bg-client-primary text-white hover:bg-client-primary-hover"
                  }`}
                >
                  {sch.title}
                </button>
                <div
                  onClick={() => onSelectDay(dayNum)}
                  className={`cursor-pointer border rounded-[10px] p-4 text-[14px] text-ink-muted leading-relaxed whitespace-pre-line transition-colors ${
                    isDayActive
                      ? "bg-client-soft/45 border-client-border"
                      : "bg-surface-page border-border-subtle/70 hover:border-client-border"
                  }`}
                >
                  {sch.description}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
