"use client";

import Link from "next/link";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TEXT_CLASSES,
} from "@/lib/permissions";
import type { OrderRow } from "./types";

interface OrdersTableProps {
  items: OrderRow[];
  loading: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onRequestDelete: (id: string, code: string) => void;
}

export function OrdersTable({
  items,
  loading,
  canEdit,
  canDelete,
  onRequestDelete,
}: OrdersTableProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[900px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            <th className="py-4 px-3">Mã</th>
            <th className="py-4 px-3">Thông tin khách</th>
            <th className="py-4 px-3">Danh sách tour</th>
            <th className="py-4 px-3">Thanh toán</th>
            <th className="py-4 px-3 text-center whitespace-nowrap">
              Trạng thái
            </th>
            <th className="py-4 px-3 whitespace-nowrap">Ngày đặt</th>
            <th className="py-4 px-3 text-center whitespace-nowrap">
              Hành động
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E0E0E0] text-sm">
          {loading ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[#667479]">
                Đang tải dữ liệu...
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[#667479]">
                Không có đơn hàng nào phù hợp.
              </td>
            </tr>
          ) : (
            items.map((ord) => (
              <tr key={ord.id} className="hover:bg-[#F5F6FA]/60 align-top">
                <td className="py-4 px-3 font-bold text-[#4880FF] whitespace-nowrap">
                  <Link
                    href={`/admin/orders/edit/${ord.id}`}
                    className="hover:underline"
                  >
                    {ord.code}
                  </Link>
                </td>
                <td className="py-4 px-3 text-xs space-y-1 text-[#202224]">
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
                <td className="py-4 px-3 space-y-2.5">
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
                        <div className="font-bold text-[#202224] line-clamp-1 max-w-[190px]">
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
                <td className="py-4 px-3 text-xs space-y-1">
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
                      className={PAYMENT_STATUS_TEXT_CLASSES[ord.paymentStatus]}
                    >
                      {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                    </span>
                  </div>
                </td>
                <td className="py-4 px-3 text-center whitespace-nowrap space-y-1.5">
                  <div>
                    <span
                      className={`inline-block whitespace-nowrap px-3 py-1 rounded-md text-xs font-bold ${
                        ORDER_STATUS_BADGE_CLASSES[ord.status]
                      }`}
                    >
                      {ORDER_STATUS_LABELS[ord.status]}
                    </span>
                  </div>
                  {ord.refundStatus === "REFUND_REQUIRED" && (
                    <div>
                      <span className="inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#B91C1C]">
                        Cần hoàn tiền
                      </span>
                    </div>
                  )}
                  {ord.refundStatus === "REFUNDED" && (
                    <div>
                      <span className="inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#CCFBF1] text-[#0F766E]">
                        Đã hoàn tiền
                      </span>
                    </div>
                  )}
                </td>
                <td className="py-4 px-3 text-xs font-semibold text-[#606060] whitespace-nowrap">
                  {formatDateTimeVN(ord.createdAt)}
                </td>
                <td className="py-4 px-3 text-center whitespace-nowrap">
                  <div className="inline-flex items-center rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] overflow-hidden">
                    <Link
                      href={`/admin/orders/edit/${ord.id}`}
                      className="p-2 hover:bg-[#4880FF]/10 text-[#202224] hover:text-[#4880FF]"
                      title={canEdit ? "Chỉnh sửa" : "Xem chi tiết"}
                      aria-label={`${canEdit ? "Chỉnh sửa" : "Xem"} đơn ${ord.code}`}
                    >
                      {canEdit ? (
                        <Pencil className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </Link>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onRequestDelete(ord.id, ord.code)}
                        className="p-2 hover:bg-red-50 text-[#B91C1C] border-l border-[#D5D5D5]"
                        title="Xóa"
                        aria-label={`Xóa đơn ${ord.code}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
