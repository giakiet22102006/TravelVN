"use client";

import React from "react";
import Link from "next/link";
import { Check, FileText, MapPin, ShieldCheck, XCircle } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";

interface TourPoliciesSectionProps {
  vehicle: string | null | undefined;
  activeHotelStar: number;
  activeSingleRoomSurcharge: number;
  inclusions?: unknown;
  exclusions?: unknown;
  visaNotes?: string | null;
  pickupPoints?: unknown;
}

function parseStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

export function TourPoliciesSection({
  vehicle,
  activeHotelStar,
  activeSingleRoomSurcharge,
  inclusions,
  exclusions,
  visaNotes,
  pickupPoints,
}: TourPoliciesSectionProps) {
  const customInclusions = parseStringList(inclusions);
  const customExclusions = parseStringList(exclusions);
  const pickupList = parseStringList(pickupPoints);
  const trimmedVisaNotes =
    typeof visaNotes === "string" ? visaNotes.trim() : "";

  const inclusionItems =
    customInclusions.length > 0
      ? customInclusions
      : [
          `Phương tiện di chuyển theo chương trình (${vehicle || "Xe du lịch đời mới"}).`,
          `Lưu trú khách sạn tiêu chuẩn ${activeHotelStar} sao (2 khách/phòng).`,
          "Các bữa ăn chính và ăn sáng buffet theo lịch trình.",
          "Vé vào cổng các điểm tham quan chính & hướng dẫn viên suốt tuyến.",
          "Bảo hiểm du lịch trọn gói & nước suối phục vụ hàng ngày.",
        ];

  const exclusionItems =
    customExclusions.length > 0
      ? customExclusions
      : [
          "Chi phí cá nhân: giặt ủi, đồ uống ngoài thực đơn, mua sắm.",
          `Phụ thu phòng đơn (${formatCurrencyVND(activeSingleRoomSurcharge)}/phòng nếu yêu cầu ở riêng).`,
          "Vé cáp treo / trò chơi tự túc ngoài mục bao gồm của từng ngày.",
          "Tiền bồi dưỡng (tip) cho tài xế và hướng dẫn viên (không bắt buộc).",
          "Thuế VAT 8–10% khi xuất hóa đơn GTGT doanh nghiệp (nếu có yêu cầu).",
        ];

  return (
    <div className="bg-white rounded-[14px] p-5 sm:p-6 border border-border-subtle shadow-sm space-y-4">
      <h2 className="text-[20px] font-bold text-ink">
        Dịch Vụ Bao Gồm &amp; Lưu Ý
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13.5px]">
        <div className="rounded-[12px] bg-status-success-bg/75 border border-status-success-border p-4 space-y-2">
          <p className="font-bold text-status-success inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>Giá tour bao gồm</span>
          </p>
          <ul className="space-y-1.5 text-ink list-disc pl-5 leading-relaxed">
            {inclusionItems.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-[12px] bg-status-warn-bg/75 border border-status-warn-border p-4 space-y-2">
          <p className="font-bold text-status-warn inline-flex items-center gap-1.5">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>Giá tour không bao gồm</span>
          </p>
          <ul className="space-y-1.5 text-ink list-disc pl-5 leading-relaxed">
            {exclusionItems.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </div>
      </div>

      {pickupList.length > 0 && (
        <div className="rounded-[12px] bg-surface-page border border-border-subtle p-4 text-[13px] space-y-2">
          <p className="font-bold text-ink inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-client-primary shrink-0" />
            <span>Điểm đón &amp; tập trung dự kiến</span>
          </p>
          <ul className="space-y-1 text-ink list-disc pl-5 leading-relaxed">
            {pickupList.map((point, idx) => (
              <li key={idx}>{point}</li>
            ))}
          </ul>
        </div>
      )}

      {trimmedVisaNotes && (
        <div className="rounded-[12px] bg-surface-page border border-border-subtle p-4 text-[13px] space-y-1.5">
          <p className="font-bold text-ink inline-flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-client-primary shrink-0" />
            <span>Lưu ý hộ chiếu &amp; Visa</span>
          </p>
          <p className="text-ink leading-relaxed whitespace-pre-line">
            {trimmedVisaNotes}
          </p>
        </div>
      )}

      <div className="rounded-[12px] bg-client-soft/60 border border-client-border p-4 text-[13px] text-ink-muted space-y-2">
        <p className="font-bold text-client-primary inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Chính Sách Hoàn / Hủy &amp; Đổi Lịch Khởi Hành</span>
        </p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 list-disc pl-5 text-ink">
          <li>
            Hủy trước ngày khởi hành từ <strong>15 ngày</strong> trở lên: Hoàn
            100% tiền cọc (hoặc đổi ngày miễn phí).
          </li>
          <li>
            Hủy trước từ <strong>7 đến 14 ngày</strong>: Phí hủy 30% tổng giá
            trị tour.
          </li>
          <li>
            Hủy trước từ <strong>3 đến 6 ngày</strong>: Phí hủy 50% tổng giá trị
            tour.
          </li>
          <li>
            Hủy trong vòng <strong>48 giờ</strong> trước khởi hành: Không hoàn
            phí cọc (trừ trường hợp bất khả kháng).
          </li>
        </ul>
        <p className="pt-1 text-[12px] text-ink-muted">
          Khách hàng vui lòng thông báo sớm tối thiểu <strong>7 ngày</strong>{" "}
          (tour trong nước) và <strong>14 ngày</strong> (tour nước ngoài) để
          được hỗ trợ giữ chỗ / đổi lịch thuận lợi nhất. Xem đầy đủ tại{" "}
          <Link
            href="/terms"
            className="text-client-primary font-semibold hover:underline"
          >
            Điều khoản dịch vụ &amp; Chính sách đặt tour
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
