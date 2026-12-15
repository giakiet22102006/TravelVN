"use client";

import Link from "next/link";
import { Download, Plane, Users } from "lucide-react";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import type { DepartureHubRow } from "./types";

function getFillBarColor(fillRate: number): string {
  if (fillRate >= 85) return "bg-[#EA0234]";
  if (fillRate >= 50) return "bg-[#F59E0B]";
  return "bg-[#0F766E]";
}

interface DeparturesTableProps {
  items: DepartureHubRow[];
  loading: boolean;
  canViewManifest: boolean;
  onOpenManifest: (depId: string) => void;
}

export function DeparturesTable({
  items,
  loading,
  canViewManifest,
  onOpenManifest,
}: DeparturesTableProps) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
      <table className="w-full min-w-[980px] text-left border-collapse">
        <thead>
          <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
            <th className="py-4 px-4">Mã đoàn &amp; Tour</th>
            <th className="py-4 px-3">Ngày đi / Về</th>
            <th className="py-4 px-3">Điểm đi &amp; Chuyến bay</th>
            <th className="py-4 px-3">Chỗ (Bán / Giữ / Trống)</th>
            <th className="py-4 px-3">Tỷ lệ lấp đầy</th>
            <th className="py-4 px-3 text-center">P.Đơn</th>
            <th className="py-4 px-4 text-right">Manifest</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E0E0E0] text-sm">
          {loading ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[#667479]">
                Đang tải lịch khởi hành...
              </td>
            </tr>
          ) : items.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-10 text-center text-[#667479]">
                Không tìm thấy lịch khởi hành nào phù hợp.
              </td>
            </tr>
          ) : (
            items.map((dep) => (
              <tr key={dep.id} className="hover:bg-[#F5F6FA]/60 align-top">
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#4880FF] tabular-nums">
                      {dep.code}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        dep.status === "ACTIVE"
                          ? "bg-[#CCFBF1] text-[#0F766E]"
                          : "bg-[#FEE2E2] text-[#B91C1C]"
                      }`}
                    >
                      {dep.status === "ACTIVE" ? "Mở bán" : "Tạm dừng"}
                    </span>
                  </div>
                  <Link
                    href={`/admin/tours/edit/${dep.tour.id}`}
                    className="text-xs font-semibold text-[#202224] hover:text-[#4880FF] line-clamp-2 mt-1 max-w-[260px] block"
                  >
                    {dep.tour.name}
                  </Link>
                  <div className="text-[11px] text-[#667479] mt-0.5 tabular-nums">
                    Giá NL:{" "}
                    {formatCurrencyVND(
                      dep.priceNewAdult > 0 ? dep.priceNewAdult : dep.priceAdult
                    )}
                  </div>
                </td>
                <td className="py-3.5 px-3 text-xs tabular-nums whitespace-nowrap">
                  <div className="font-bold text-[#202224]">
                    {formatDateVN(dep.departureDate)}
                  </div>
                  {dep.returnDate && (
                    <div className="text-[#606060] mt-0.5">
                      Về: {formatDateVN(dep.returnDate)}
                    </div>
                  )}
                </td>
                <td className="py-3.5 px-3 text-xs">
                  <div className="font-semibold text-[#202224]">
                    {dep.departureLocation}
                  </div>
                  {(dep.airline || dep.flightOut || dep.flightBack) && (
                    <div className="text-[#4880FF] mt-0.5 space-y-0.5">
                      <div className="inline-flex items-center gap-1 font-medium">
                        <Plane className="w-3 h-3 shrink-0" />
                        <span>{dep.airline || "Chuyến bay"}</span>
                      </div>
                      {dep.flightOut && (
                        <div className="text-[11px] text-[#606060]">
                          Đi: {dep.flightOut}
                        </div>
                      )}
                      {dep.flightBack && (
                        <div className="text-[11px] text-[#606060]">
                          Về: {dep.flightBack}
                        </div>
                      )}
                    </div>
                  )}
                </td>
                <td className="py-3.5 px-3 text-xs tabular-nums">
                  <div className="font-semibold text-[#202224]">
                    <span className="text-[#0F766E]">{dep.soldSeats}</span> /{" "}
                    <span className="text-[#B45309]">{dep.heldSeats}</span> /{" "}
                    <span className="text-[#4880FF]">
                      {dep.remainingSeats}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#667479] mt-0.5">
                    {dep.orderCount} đơn • NL {dep.stockAdult} / TE{" "}
                    {dep.stockChild} / EB {dep.stockBaby}
                  </div>
                </td>
                <td className="py-3.5 px-3 min-w-[140px]">
                  <div className="flex items-center justify-between text-xs font-bold text-[#202224] tabular-nums mb-1">
                    <span>{dep.fillRate}%</span>
                    <span className="text-[11px] font-medium text-[#606060]">
                      {dep.soldSeats + dep.heldSeats}/{dep.totalCapacity}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EAECEE] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${getFillBarColor(dep.fillRate)}`}
                      style={{ width: `${Math.min(100, dep.fillRate)}%` }}
                    />
                  </div>
                </td>
                <td className="py-3.5 px-3 text-center text-xs font-bold text-[#202224] tabular-nums">
                  {dep.totalSingleRooms}
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  {canViewManifest ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenManifest(dep.id)}
                        className="h-9 px-3 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] hover:text-[#4880FF] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Xem khách
                      </button>
                      <a
                        href={`/api/admin/departures/${encodeURIComponent(dep.id)}/manifest?format=csv`}
                        className="h-9 px-3 rounded-lg bg-[#0F766E] hover:bg-[#0D5F59] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </a>
                    </div>
                  ) : (
                    <span className="text-xs text-[#667479]">—</span>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
