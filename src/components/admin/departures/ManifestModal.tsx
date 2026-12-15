"use client";

import { Download, Loader2, X } from "lucide-react";
import { formatDateVN } from "@/lib/format";
import type { ManifestPayload } from "./types";

interface ManifestModalProps {
  open: boolean;
  loading: boolean;
  error: string;
  data: ManifestPayload | null;
  onClose: () => void;
}

export function ManifestModal({
  open,
  loading,
  error,
  data,
  onClose,
}: ManifestModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-[#E0E0E0] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E0E0E0] flex items-center justify-between gap-3 bg-[#FCFDFD]">
          <div>
            <h2 className="text-base font-bold text-[#202224]">
              Danh sách hành khách (Manifest)
              {data ? ` — ${data.departure.code}` : ""}
            </h2>
            {data && (
              <p className="text-xs text-[#606060] mt-0.5">
                {data.departure.tourName} • Khởi hành{" "}
                {formatDateVN(data.departure.departureDate)} tại{" "}
                {data.departure.departureLocation} ({data.totalPassengers} dòng)
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {data && (
              <a
                href={`/api/admin/departures/${encodeURIComponent(data.departure.id)}/manifest?format=csv`}
                className="h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5F59] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Tải Excel / CSV
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-9 h-9 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center text-[#606060]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#606060]">
              <Loader2 className="w-4 h-4 animate-spin text-[#4880FF]" />
              Đang tải danh sách hành khách...
            </div>
          ) : error ? (
            <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 p-4 text-sm font-medium">
              {error}
            </div>
          ) : !data || data.rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#667479]">
              Chưa có hành khách nào đặt lịch khởi hành này.
            </div>
          ) : (
            <table className="w-full min-w-[820px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5F6FA] border-y border-[#E0E0E0] text-[#606060]">
                  <th className="py-2.5 px-2.5 font-bold">STT</th>
                  <th className="py-2.5 px-2.5 font-bold">Mã đơn</th>
                  <th className="py-2.5 px-2.5 font-bold">TT</th>
                  <th className="py-2.5 px-2.5 font-bold">Hành khách</th>
                  <th className="py-2.5 px-2.5 font-bold">Hạng / GT</th>
                  <th className="py-2.5 px-2.5 font-bold">Ngày sinh</th>
                  <th className="py-2.5 px-2.5 font-bold">CCCD / HC</th>
                  <th className="py-2.5 px-2.5 font-bold">Liên hệ</th>
                  <th className="py-2.5 px-2.5 font-bold">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E0E0]">
                {data.rows.map((r) => (
                  <tr key={`${r.orderCode}-${r.stt}`}>
                    <td className="py-2.5 px-2.5 tabular-nums text-[#606060]">
                      {r.stt}
                    </td>
                    <td className="py-2.5 px-2.5 font-bold text-[#4880FF] whitespace-nowrap">
                      {r.orderCode}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.paymentStatusLabel === "Đã thanh toán"
                            ? "bg-[#CCFBF1] text-[#0F766E]"
                            : "bg-amber-100 text-[#B45309]"
                        }`}
                      >
                        {r.paymentStatusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 font-semibold text-[#202224]">
                      {r.passengerName}
                      {r.singleRoomCount > 0 && (
                        <span className="ml-1.5 text-[10px] font-bold text-[#B45309] bg-amber-50 px-1.5 py-0.5 rounded">
                          +{r.singleRoomCount} P.Đơn
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-[#606060] whitespace-nowrap">
                      {r.tierLabel}
                      {r.genderLabel ? ` • ${r.genderLabel}` : ""}
                    </td>
                    <td className="py-2.5 px-2.5 tabular-nums whitespace-nowrap">
                      {r.birthDate || "—"}
                    </td>
                    <td className="py-2.5 px-2.5 tabular-nums text-[#606060]">
                      {r.documentNumber || "—"}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <div className="font-semibold text-[#202224]">
                        {r.contactName}
                      </div>
                      <div className="text-[#606060]">{r.contactPhone}</div>
                    </td>
                    <td className="py-2.5 px-2.5 text-[#606060] max-w-[160px] truncate">
                      {r.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
