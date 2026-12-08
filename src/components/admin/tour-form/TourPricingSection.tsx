"use client";

import { Info } from "lucide-react";
import { LOCATION_OPTIONS, type TourFormValues } from "./tourFormState";

interface TourPricingSectionProps {
  form: TourFormValues;
  hasDepartures: boolean;
  departureCount: number;
  onPatch: (patch: Partial<TourFormValues>) => void;
  onToggleLocation: (loc: string) => void;
}

const NUM_INPUT_CLS =
  "h-10 px-3 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed";

export function TourPricingSection({
  form,
  hasDepartures,
  departureCount,
  onPatch,
  onToggleLocation,
}: TourPricingSectionProps) {
  return (
    <>
      {hasDepartures && (
        <div className="rounded-xl bg-[#EAF2FF] border border-[#BFD6FF] text-[#1E40AF] px-4 py-3.5 flex items-start gap-3 text-sm">
          <Info className="w-5 h-5 shrink-0 mt-0.5 text-[#4880FF]" />
          <div>
            <p className="font-bold">
              Giá bán, số chỗ trống &amp; ngày khởi hành đang ở chế độ chỉ đọc
              (Tự động đồng bộ)
            </p>
            <p className="text-xs text-[#1E3A8A] mt-0.5 leading-relaxed">
              Tour này hiện có <strong>{departureCount}</strong> lịch khởi hành
              riêng. Các thông số giá, số chỗ và ngày khởi hành bên dưới sẽ tự
              động đồng bộ từ mục{" "}
              <strong>Quản lý Lịch khởi hành &amp; Giá theo ngày</strong> ở cuối
              trang và sẽ không bị ghi đè khi bạn bấm Cập nhật tour.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-[#606060]">
            Giá cũ (VNĐ)
          </label>
          <div className="grid grid-cols-[90px_1fr] items-center gap-3">
            <span className="text-xs font-semibold text-[#606060]">
              Người lớn
            </span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.priceAdult}
              onChange={(e) => onPatch({ priceAdult: Number(e.target.value) })}
              className={NUM_INPUT_CLS}
            />
            <span className="text-xs font-semibold text-[#606060]">Trẻ em</span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.priceChild}
              onChange={(e) => onPatch({ priceChild: Number(e.target.value) })}
              className={NUM_INPUT_CLS}
            />
            <span className="text-xs font-semibold text-[#606060]">Em bé</span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.priceBaby}
              onChange={(e) => onPatch({ priceBaby: Number(e.target.value) })}
              className={NUM_INPUT_CLS}
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-[#606060]">
            Giá mới (VNĐ)
          </label>
          <div className="grid grid-cols-[90px_1fr] items-center gap-3">
            <span className="text-xs font-semibold text-[#606060]">
              Người lớn
            </span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.priceNewAdult}
              onChange={(e) =>
                onPatch({ priceNewAdult: Number(e.target.value) })
              }
              className={NUM_INPUT_CLS}
            />
            <span className="text-xs font-semibold text-[#606060]">Trẻ em</span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.priceNewChild}
              onChange={(e) =>
                onPatch({ priceNewChild: Number(e.target.value) })
              }
              className={NUM_INPUT_CLS}
            />
            <span className="text-xs font-semibold text-[#606060]">Em bé</span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.priceNewBaby}
              onChange={(e) =>
                onPatch({ priceNewBaby: Number(e.target.value) })
              }
              className={NUM_INPUT_CLS}
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-[#606060]">
            Còn lại (Số chỗ)
          </label>
          <div className="grid grid-cols-[90px_1fr] items-center gap-3">
            <span className="text-xs font-semibold text-[#606060]">
              Người lớn
            </span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.stockAdult}
              onChange={(e) => onPatch({ stockAdult: Number(e.target.value) })}
              className={NUM_INPUT_CLS}
            />
            <span className="text-xs font-semibold text-[#606060]">Trẻ em</span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.stockChild}
              onChange={(e) => onPatch({ stockChild: Number(e.target.value) })}
              className={NUM_INPUT_CLS}
            />
            <span className="text-xs font-semibold text-[#606060]">Em bé</span>
            <input
              type="number"
              min={0}
              disabled={hasDepartures}
              value={form.stockBaby}
              onChange={(e) => onPatch({ stockBaby: Number(e.target.value) })}
              className={NUM_INPUT_CLS}
            />
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-[#606060]">
            Những địa điểm có tour (Điểm khởi hành)
          </label>
          <div className="rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] p-4 grid grid-cols-2 gap-3">
            {LOCATION_OPTIONS.map((loc) => (
              <label
                key={loc}
                className="flex items-center gap-2 text-sm font-medium text-[#202224] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.locations.includes(loc)}
                  onChange={() => onToggleLocation(loc)}
                  className="w-4 h-4 rounded accent-[#4880FF]"
                />
                <span>{loc}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Time, Vehicle, Departure Date */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <label className="block text-sm font-semibold text-[#606060] mb-2">
            Thời gian
          </label>
          <input
            type="text"
            value={form.time}
            onChange={(e) => onPatch({ time: e.target.value })}
            placeholder="Ví dụ: 6 Ngày 5 Đêm"
            className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#606060] mb-2">
            Phương tiện
          </label>
          <input
            type="text"
            value={form.vehicle}
            onChange={(e) => onPatch({ vehicle: e.target.value })}
            placeholder="Ví dụ: Ô tô 45 chỗ"
            className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#606060] mb-2">
            Ngày khởi hành
          </label>
          <input
            type="date"
            disabled={hasDepartures}
            value={form.departureDate}
            onChange={(e) => onPatch({ departureDate: e.target.value })}
            className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white disabled:bg-[#EAECEE] disabled:text-[#606060] disabled:cursor-not-allowed"
          />
        </div>
      </div>
    </>
  );
}
