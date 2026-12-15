"use client";

import Link from "next/link";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TEXT_CLASSES,
} from "@/lib/permissions";
import type { RecentOrder } from "./types";

interface DashboardRecentOrdersProps {
  recentOrders: RecentOrder[];
  canViewOrders: boolean;
  canEditOrders: boolean;
}

export function DashboardRecentOrders({
  recentOrders,
  canViewOrders,
  canEditOrders,
}: DashboardRecentOrdersProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-hidden">
      <div className="px-6 py-5 border-b border-[#E0E0E0] flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#202224]">Đơn hàng mới</h2>
        {canViewOrders && (
          <Link
            href="/admin/orders"
            className="text-sm font-bold text-[#4880FF] hover:underline"
          >
            Xem tất cả
          </Link>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              <th className="py-4 px-4">Mã</th>
              <th className="py-4 px-4">Thông tin khách</th>
              <th className="py-4 px-4">Danh sách tour</th>
              <th className="py-4 px-4">Thanh toán</th>
              <th className="py-4 px-4 text-center">Trạng thái</th>
              <th className="py-4 px-4 text-right">Ngày đặt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {recentOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#667479]">
                  Chưa có đơn hàng nào.
                </td>
              </tr>
            ) : (
              recentOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-[#F5F6FA]/60 align-top">
                  <td className="py-4 px-4">
                    {canViewOrders || canEditOrders ? (
                      <Link
                        href={`/admin/orders/edit/${ord.id}`}
                        className="font-bold text-[#4880FF] hover:underline"
                      >
                        {ord.code}
                      </Link>
                    ) : (
                      <span className="font-bold text-[#202224]">
                        {ord.code}
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-xs space-y-1 text-[#202224]">
                    <div>
                      <span className="text-[#667479]">Họ tên: </span>
                      <span className="font-bold">{ord.fullName}</span>
                    </div>
                    <div>
                      <span className="text-[#667479]">SĐT: </span>
                      <span className="font-semibold">{ord.phone}</span>
                    </div>
                    {ord.note && (
                      <div>
                        <span className="text-[#667479]">Ghi chú: </span>
                        <span>{ord.note}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-4 px-4 space-y-2.5">
                    {ord.items.map((it) => (
                      <div key={it.id} className="flex items-start gap-2.5">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#F5F6FA] border border-[#E0E0E0] shrink-0">
                          {it.avatar ? (
                            <img
                              src={it.avatar}
                              alt={it.name}
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="text-xs space-y-0.5">
                          <div className="font-bold text-[#202224] line-clamp-1 max-w-[240px]">
                            {it.name}
                          </div>
                          {it.quantityAdult > 0 && (
                            <div className="text-[#606060]">
                              Người lớn: {it.quantityAdult} x{" "}
                              {formatCurrencyVND(it.priceNewAdult)}
                            </div>
                          )}
                          {it.quantityChild > 0 && (
                            <div className="text-[#606060]">
                              Trẻ em: {it.quantityChild} x{" "}
                              {formatCurrencyVND(it.priceNewChild)}
                            </div>
                          )}
                          {it.quantityBaby > 0 && (
                            <div className="text-[#606060]">
                              Em bé: {it.quantityBaby} x{" "}
                              {formatCurrencyVND(it.priceNewBaby)}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </td>
                  <td className="py-4 px-4 text-xs space-y-1">
                    <div>Tổng tiền: {formatCurrencyVND(ord.subTotal)}</div>
                    <div>Giảm: {formatCurrencyVND(ord.discount)}</div>
                    {ord.couponCode && (
                      <div>
                        Mã giảm:{" "}
                        <span className="font-bold">{ord.couponCode}</span>
                      </div>
                    )}
                    <div>
                      Thanh toán:{" "}
                      <span className="font-extrabold text-[#B91C1C]">
                        {formatCurrencyVND(ord.total)}
                      </span>
                    </div>
                    <div>PTTT: {PAYMENT_METHOD_LABELS[ord.paymentMethod]}</div>
                    <div>
                      TTTT:{" "}
                      <span
                        className={
                          PAYMENT_STATUS_TEXT_CLASSES[ord.paymentStatus]
                        }
                      >
                        {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-center">
                    <span
                      className={`inline-block px-3 py-1 rounded-md text-xs font-bold ${
                        ORDER_STATUS_BADGE_CLASSES[ord.status]
                      }`}
                    >
                      {ORDER_STATUS_LABELS[ord.status]}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-right text-xs font-semibold text-[#606060] whitespace-nowrap">
                    {formatDateTimeVN(ord.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
