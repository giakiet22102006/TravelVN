"use client";

import React from "react";
import Link from "next/link";
import { Check, ShieldCheck, XCircle } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";

interface TourPoliciesSectionProps {
  vehicle: string | null | undefined;
  activeHotelStar: number;
  activeSingleRoomSurcharge: number;
}

export function TourPoliciesSection({
  vehicle,
  activeHotelStar,
  activeSingleRoomSurcharge,
}: TourPoliciesSectionProps) {
  return (
    <div className="bg-white rounded-[14px] p-5 sm:p-6 border border-border-subtle shadow-sm">
      <h2 className="text-[20px] font-bold text-ink mb-4">
        Dịch Vụ Bao Gồm &amp; Lưu Ý
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13.5px]">
        <div className="rounded-[12px] bg-status-success-bg/75 border border-status-success-border p-4 space-y-2">
          <p className="font-bold text-status-success inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>Giá tour bao gồm</span>
          </p>
          <ul className="space-y-1.5 text-ink list-disc pl-5 leading-relaxed">
            <li>
              Phương tiện di chuyển theo chương trình (
              {vehicle || "Xe du lịch đời mới"}).
            </li>
            <li>
              Lưu trú khách sạn tiêu chuẩn {activeHotelStar} sao (2 khách/phòng).
            </li>
            <li>Các bữa ăn chính và ăn sáng buffet theo lịch trình.</li>
            <li>
              Vé vào cổng các điểm tham quan chính &amp; hướng dẫn viên suốt
              tuyến.
            </li>
            <li>
              Bảo hiểm du lịch trọn gói &amp; nước suối phục vụ hàng ngày.
            </li>
          </ul>
        </div>

        <div className="rounded-[12px] bg-status-warn-bg/75 border border-status-warn-border p-4 space-y-2">
          <p className="font-bold text-status-warn inline-flex items-center gap-1.5">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>Giá tour không bao gồm</span>
          </p>
          <ul className="space-y-1.5 text-ink list-disc pl-5 leading-relaxed">
            <li>
              Chi phí cá nhân: giặt ủi, đồ uống ngoài thực đơn, mua sắm.
            </li>
            <li>
              Phụ thu phòng đơn ({formatCurrencyVND(activeSingleRoomSurcharge)}
              /phòng nếu yêu cầu ở riêng).
            </li>
            <li>
              Vé cáp treo / trò chơi tự túc ngoài mục bao gồm của từng ngày.
            </li>
            <li>
              Tiền bồi dưỡng (tip) cho tài xế và hướng dẫn viên (không bắt
              buộc).
            </li>
            <li>
              Thuế VAT 8–10% khi xuất hóa đơn GTGT doanh nghiệp (nếu có yêu
              cầu).
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-4 rounded-[12px] bg-client-soft/60 border border-client-border p-4 text-[13px] text-ink-muted space-y-2">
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
