"use client";

import { Plus, Trash2 } from "lucide-react";
import type { TourScheduleItem } from "../TourForm";

interface TourSchedulesSectionProps {
  information: string;
  schedules: TourScheduleItem[];
  onInformationChange: (value: string) => void;
  onAddSchedule: () => void;
  onUpdateSchedule: (
    index: number,
    field: "title" | "description",
    value: string
  ) => void;
  onRemoveSchedule: (index: number) => void;
}

export function TourSchedulesSection({
  information,
  schedules,
  onInformationChange,
  onAddSchedule,
  onUpdateSchedule,
  onRemoveSchedule,
}: TourSchedulesSectionProps) {
  return (
    <>
      <div>
        <label className="block text-sm font-semibold text-[#606060] mb-2">
          Thông tin tour
        </label>
        <textarea
          rows={5}
          value={information}
          onChange={(e) => onInformationChange(e.target.value)}
          placeholder="Nhập thông tin chi tiết về tour..."
          className="w-full p-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
        />
      </div>

      <div className="space-y-4">
        <label className="block text-sm font-semibold text-[#606060]">
          Lịch trình tour
        </label>
        <div className="space-y-4">
          {schedules.map((sch, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#D5D5D5] bg-[#F5F6FA] p-4 space-y-3"
            >
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={sch.title}
                  onChange={(e) =>
                    onUpdateSchedule(idx, "title", e.target.value)
                  }
                  placeholder={
                    idx === 0
                      ? "Ví dụ: NGÀY 1 | TP.HCM – THỦ ĐÔ HÀ NỘI"
                      : `Ví dụ: NGÀY ${idx + 1} | Tiêu đề lịch trình...`
                  }
                  className="flex-1 h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
                />
                <button
                  type="button"
                  aria-label={`Xóa lịch trình ngày ${idx + 1}`}
                  onClick={() => onRemoveSchedule(idx)}
                  className="h-10 w-10 rounded-lg bg-[#EF3826] text-white flex items-center justify-center hover:bg-red-700"
                  title="Xóa lịch trình"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={3}
                value={sch.description}
                onChange={(e) =>
                  onUpdateSchedule(idx, "description", e.target.value)
                }
                placeholder={`Nhập nội dung chi tiết cho ngày ${idx + 1}...`}
                className="w-full p-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onAddSchedule}
          className="h-10 px-4 rounded-lg bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Thêm lịch trình
        </button>
      </div>
    </>
  );
}
