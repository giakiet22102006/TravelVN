"use client";

import { Edit3, Loader2, Plane, Trash2 } from "lucide-react";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import type { DepartureItem } from "./types";

interface DeparturesListTableProps {
  departures: DepartureItem[];
  loading: boolean;
  deletingId: string | null;
  onEdit: (dep: DepartureItem) => void;
  onRequestDelete: (dep: DepartureItem) => void;
}

export function DeparturesListTable({
  departures,
  loading,
  deletingId,
  onEdit,
  onRequestDelete,
}: DeparturesListTableProps) {
  if (loading) {
    return (
      <div className="py-8 text-center text-sm text-[#606060]">
        Đang tải danh sách lịch khởi hành...
      </div>
    );
  }

  if (departures.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-[#606060] bg-[#F5F6FA] rounded-xl border border-dashed border-[#D5D5D5]">
        Chưa có lịch khởi hành riêng. Tour đang dùng cấu hình giá và số chỗ mặc
        định.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="bg-[#F5F6FA] border-y border-[#E0E0E0] text-xs text-[#606060]">
            <th className="py-2.5 px-3 font-semibold">Mã lịch</th>
            <th className="py-2.5 px-3 font-semibold">Khởi hành / Về</th>
            <th className="py-2.5 px-3 font-semibold">Điểm đi &amp; Bay</th>
            <th className="py-2.5 px-3 font-semibold">Giá NL / P.Đơn</th>
            <th className="py-2.5 px-3 font-semibold">Chỗ (NL/TE/EB)</th>
            <th className="py-2.5 px-3 font-semibold">Trạng thái</th>
            <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E0E0E0]">
          {departures.map((dep) => (
            <tr key={dep.id} className="hover:bg-[#F5F6FA]/60">
              <td className="py-3 px-3 font-bold text-[#202224] tabular-nums">
                {dep.code}
              </td>
              <td className="py-3 px-3 tabular-nums text-xs">
                <div className="font-semibold text-[#202224]">
                  {formatDateVN(dep.departureDate)}
                </div>
                {dep.returnDate && (
                  <div className="text-[#606060]">
                    Về: {formatDateVN(dep.returnDate)}
                  </div>
                )}
              </td>
              <td className="py-3 px-3 text-xs">
                <div className="font-semibold text-[#202224]">
                  {dep.departureLocation}
                </div>
                {(dep.airline || dep.flightOut) && (
                  <div className="text-[#4880FF] inline-flex items-center gap-1 mt-0.5">
                    <Plane className="w-3 h-3" />
                    <span>
                      {dep.airline}
                      {dep.flightOut ? ` (${dep.flightOut})` : ""}
                    </span>
                  </div>
                )}
              </td>
              <td className="py-3 px-3 tabular-nums text-xs">
                <div className="font-bold text-[#B91C1C]">
                  {formatCurrencyVND(
                    dep.priceNewAdult > 0 ? dep.priceNewAdult : dep.priceAdult
                  )}
                </div>
                <div className="text-[#606060]">
                  P.Đơn: {formatCurrencyVND(dep.singleRoomSurcharge)}
                </div>
              </td>
              <td className="py-3 px-3 tabular-nums text-xs font-semibold text-[#202224]">
                {dep.stockAdult} / {dep.stockChild} / {dep.stockBaby}
              </td>
              <td className="py-3 px-3">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    dep.status === "ACTIVE"
                      ? "bg-[#CCFBF1] text-[#0F766E]"
                      : "bg-[#FEE2E2] text-[#B91C1C]"
                  }`}
                >
                  {dep.status === "ACTIVE" ? "Hoạt động" : "Tạm dừng"}
                </span>
              </td>
              <td className="py-3 px-3 text-right">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEdit(dep)}
                    title="Sửa lịch khởi hành"
                    className="p-2 rounded-lg border border-[#D5D5D5] text-[#4880FF] hover:bg-[#EAF2FF]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === dep.id}
                    onClick={() => onRequestDelete(dep)}
                    title="Xóa lịch khởi hành"
                    className="p-2 rounded-lg border border-[#FECACA] text-[#EF3826] hover:bg-[#FEE2E2] disabled:opacity-50"
                  >
                    {deletingId === dep.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
