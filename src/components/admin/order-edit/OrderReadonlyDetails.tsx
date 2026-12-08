"use client";

import { Building2, Plane, Users } from "lucide-react";
import {
  formatCurrencyVND,
  formatDateTimeVN,
  formatDateVN,
} from "@/lib/format";
import type { OrderPassengerInput } from "@/types/ota";
import {
  GENDER_LABELS,
  TIER_LABELS,
  formatCancelReason,
  type OrderDetail,
} from "./types";

interface OrderReadonlyDetailsProps {
  order: OrderDetail;
}

function OrderVatInvoiceBox({ order }: { order: OrderDetail }) {
  const vat = order.vatInvoice;
  if (!vat || typeof vat !== "object" || (!vat.companyName && !vat.taxCode)) {
    return null;
  }

  return (
    <div className="rounded-xl bg-[#EAF2FF]/60 border border-[#BFD6FF] p-4 space-y-2">
      <h2 className="text-sm font-bold text-[#1E3A8A] flex items-center gap-2">
        <Building2 className="w-4 h-4 text-[#4880FF]" />
        <span>Thông tin xuất hóa đơn GTGT (VAT)</span>
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
        <div>
          <span className="text-[#606060]">Tên công ty: </span>
          <strong className="text-[#202224]">{vat.companyName || "—"}</strong>
        </div>
        <div>
          <span className="text-[#606060]">Mã số thuế: </span>
          <strong className="font-mono text-[#202224]">
            {vat.taxCode || "—"}
          </strong>
        </div>
        <div>
          <span className="text-[#606060]">Địa chỉ: </span>
          <strong className="text-[#202224]">
            {vat.companyAddress || "—"}
          </strong>
        </div>
        <div>
          <span className="text-[#606060]">Email nhận hóa đơn: </span>
          <strong className="text-[#202224]">{vat.invoiceEmail || "—"}</strong>
        </div>
      </div>
    </div>
  );
}

export function OrderReadonlyDetails({ order }: OrderReadonlyDetailsProps) {
  const allPassengers = order.items.flatMap((it) => {
    if (!Array.isArray(it.passengers)) return [];
    return (it.passengers as OrderPassengerInput[]).map((p) => ({
      ...p,
      tourName: it.name,
    }));
  });

  return (
    <>
      {/* Readonly Tour Items */}
      <div className="space-y-3 pt-2 border-t border-[#E0E0E0]">
        <h2 className="text-sm font-bold text-[#202224]">Danh sách tour</h2>
        <div className="space-y-3">
          {order.items.map((it) => (
            <div
              key={it.id}
              className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#F5F6FA] border border-[#E0E0E0]"
            >
              <div className="w-20 h-20 rounded-lg overflow-hidden bg-white border border-[#E0E0E0] shrink-0">
                {it.avatar ? (
                  <img
                    src={it.avatar}
                    alt={it.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div className="flex-1 text-sm space-y-1">
                <div className="font-bold text-[#202224]">
                  {it.name}
                  {it.departureCode && (
                    <span className="ml-2 text-xs font-semibold text-[#4880FF]">
                      ({it.departureCode})
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#606060] flex flex-wrap gap-x-4 gap-y-1">
                  {it.quantityAdult > 0 && (
                    <span>
                      Người lớn: <b>{it.quantityAdult}</b> x{" "}
                      {formatCurrencyVND(it.priceNewAdult)}
                    </span>
                  )}
                  {it.quantityChild > 0 && (
                    <span>
                      Trẻ em: <b>{it.quantityChild}</b> x{" "}
                      {formatCurrencyVND(it.priceNewChild)}
                    </span>
                  )}
                  {it.quantityBaby > 0 && (
                    <span>
                      Em bé: <b>{it.quantityBaby}</b> x{" "}
                      {formatCurrencyVND(it.priceNewBaby)}
                    </span>
                  )}
                  {(it.singleRoomCount || 0) > 0 && (
                    <span>
                      Phụ thu phòng đơn: <b>{it.singleRoomCount}</b> x{" "}
                      {formatCurrencyVND(it.singleRoomSurcharge || 0)}
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#606060]">
                  Ngày khởi hành: <b>{formatDateVN(it.departureDate)}</b> • Khởi
                  hành tại: <b>{it.departureLocation}</b>
                </div>
                {(it.airline || it.flightOut) && (
                  <div className="text-xs text-[#4880FF] inline-flex items-center gap-1.5">
                    <Plane className="w-3.5 h-3.5" />
                    <span>
                      {it.airline}
                      {it.flightOut ? ` • Đi: ${it.flightOut}` : ""}
                      {it.flightBack ? ` • Về: ${it.flightBack}` : ""}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Passenger Manifest Table */}
      <div className="space-y-3 pt-2 border-t border-[#E0E0E0]">
        <h2 className="text-sm font-bold text-[#202224] flex items-center gap-2">
          <Users className="w-4 h-4 text-[#4880FF]" />
          <span>Danh sách hành khách ({allPassengers.length})</span>
        </h2>
        {allPassengers.length === 0 ? (
          <p className="text-xs text-[#606060] italic">
            Đơn hàng này không có danh sách hành khách chi tiết.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5F6FA] border-y border-[#E0E0E0] text-[#606060]">
                  <th className="py-2 px-3 font-semibold">STT</th>
                  <th className="py-2 px-3 font-semibold">Họ và tên</th>
                  <th className="py-2 px-3 font-semibold">Hạng vé</th>
                  <th className="py-2 px-3 font-semibold">Giới tính</th>
                  <th className="py-2 px-3 font-semibold">Ngày sinh</th>
                  <th className="py-2 px-3 font-semibold">CCCD / Hộ chiếu</th>
                  <th className="py-2 px-3 font-semibold">Tour</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]">
                {allPassengers.map((p, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 tabular-nums text-[#606060]">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#202224]">
                      {p.fullName}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#4880FF]">
                      {TIER_LABELS[p.tier] || p.tier}
                    </td>
                    <td className="py-2 px-3">
                      {GENDER_LABELS[p.gender] || p.gender}
                    </td>
                    <td className="py-2 px-3 tabular-nums">
                      {formatDateVN(p.birthDate)}
                    </td>
                    <td className="py-2 px-3 tabular-nums text-[#606060]">
                      {p.documentNumber || "—"}
                    </td>
                    <td className="py-2 px-3 text-[#606060] max-w-[200px] truncate">
                      {p.tourName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Readonly Payment Breakdown & Reconciliation Audit Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-3 border-t border-[#E0E0E0] text-sm">
        <div className="space-y-2">
          <h2 className="font-bold text-[#202224] mb-2">
            Thanh toán &amp; Điểm thưởng
          </h2>
          <div className="flex justify-between max-w-sm">
            <span className="text-[#606060]">Tổng tiền:</span>
            <span className="font-semibold tabular-nums">
              {formatCurrencyVND(order.subTotal)}
            </span>
          </div>
          <div className="flex justify-between max-w-sm">
            <span className="text-[#606060]">Giảm giá:</span>
            <span className="font-semibold tabular-nums">
              {formatCurrencyVND(order.discount)}
            </span>
          </div>
          {order.couponCode && (
            <div className="flex justify-between max-w-sm">
              <span className="text-[#606060]">Mã giảm:</span>
              <span className="font-bold text-[#4880FF]">
                {order.couponCode}
              </span>
            </div>
          )}
          <div className="flex justify-between max-w-sm">
            <span className="text-[#606060]">Điểm đã đổi:</span>
            <span className="font-semibold tabular-nums">
              {(order.pointsRedeemed ?? 0).toLocaleString("vi-VN")} điểm (giảm{" "}
              {formatCurrencyVND(order.pointsDiscount ?? 0)})
            </span>
          </div>
          <div className="flex justify-between max-w-sm">
            <span className="text-[#606060]">Điểm tích lũy:</span>
            <span className="font-semibold text-[#0F766E] tabular-nums">
              +{(order.pointsEarned ?? 0).toLocaleString("vi-VN")} điểm
            </span>
          </div>
          <div className="flex justify-between max-w-sm pt-2 border-t border-[#E0E0E0] text-base">
            <span className="font-bold text-[#202224]">Thanh toán:</span>
            <span className="font-extrabold text-[#B91C1C] tabular-nums">
              {formatCurrencyVND(order.total)}
            </span>
          </div>
        </div>

        <div className="space-y-2 rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-4">
          <h2 className="font-bold text-[#202224] mb-2">
            Đối soát &amp; Lịch sử vận hành
          </h2>
          <div className="grid grid-cols-[150px_1fr] gap-y-2 text-xs">
            <span className="text-[#606060]">Mã giao dịch (Ref):</span>
            <span className="font-semibold text-[#202224] break-all">
              {order.paymentRef || "—"}
            </span>

            <span className="text-[#606060]">Thời điểm thanh toán:</span>
            <span className="font-semibold text-[#202224] tabular-nums">
              {order.paidAt ? formatDateTimeVN(order.paidAt) : "Chưa thanh toán"}
            </span>

            <span className="text-[#606060]">Hạn giữ chỗ:</span>
            <span className="font-semibold text-[#202224] tabular-nums">
              {order.expiresAt
                ? formatDateTimeVN(order.expiresAt)
                : "Không áp dụng"}
            </span>

            <span className="text-[#606060]">Lý do hủy:</span>
            <span className="font-semibold text-[#B91C1C]">
              {formatCancelReason(order.cancelReason)}
            </span>

            <span className="text-[#606060]">Cập nhật bởi:</span>
            <span className="font-semibold text-[#202224]">
              {order.updatedBy?.fullName || "Hệ thống / Tự động"}
            </span>
          </div>
        </div>
      </div>

      <OrderVatInvoiceBox order={order} />
    </>
  );
}
