"use client";

import React, { useState } from "react";

interface TourOverviewSectionProps {
  information: string | null;
}

export function TourOverviewSection({ information }: TourOverviewSectionProps) {
  const [expandedInfo, setExpandedInfo] = useState(false);

  return (
    <div className="bg-white rounded-[14px] p-5 sm:p-6 border border-border-subtle shadow-sm">
      <h2 className="text-[20px] font-bold text-ink mb-4">Thông Tin Tour</h2>
      <div
        className={`text-[14px] text-ink-muted leading-relaxed whitespace-pre-line ${
          !expandedInfo ? "line-clamp-6" : ""
        }`}
      >
        {information ||
          "Hành trình du lịch trọn gói tiêu chuẩn cao cấp cùng đội ngũ hướng dẫn viên chuyên nghiệp từ VN.TRAVEL."}
      </div>

      {(information?.length || 0) > 220 && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setExpandedInfo((v) => !v)}
            className="px-5 py-2 rounded-[8px] border border-client-primary text-client-primary hover:bg-client-primary hover:text-white text-[13px] font-semibold transition-colors"
          >
            {expandedInfo ? "Thu gọn" : "Xem tất cả"}
          </button>
        </div>
      )}
    </div>
  );
}
