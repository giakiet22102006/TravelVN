"use client";

import { Loader2, X } from "lucide-react";
import { type DepartureFormState, LOCATION_CHOICES } from "./types";

interface DepartureFormProps {
  editingId: string | null;
  form: DepartureFormState;
  saving: boolean;
  onChange: <K extends keyof DepartureFormState>(
    key: K,
    value: DepartureFormState[K]
  ) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function DepartureForm({
  editingId,
  form,
  saving,
  onChange,
  onSubmit,
  onClose,
}: DepartureFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-[#C5D6FF] bg-[#F5F6FA] p-5 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[#202224]">
          {editingId ? `Chỉnh sửa lịch ${form.code}` : "Tạo lịch khởi hành mới"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#606060] hover:text-[#202224]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Mã lịch (tự động nếu trống)
          </label>
          <input
            type="text"
            value={form.code}
            onChange={(e) => onChange("code", e.target.value)}
            placeholder="VD: TOUR001-260615"
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm uppercase"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Ngày khởi hành <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            required
            value={form.departureDate}
            onChange={(e) => onChange("departureDate", e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Ngày về
          </label>
          <input
            type="date"
            value={form.returnDate}
            onChange={(e) => onChange("returnDate", e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Điểm khởi hành <span className="text-red-500">*</span>
          </label>
          <select
            value={form.departureLocation}
            onChange={(e) => onChange("departureLocation", e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
          >
            {LOCATION_CHOICES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Hãng bay / Phương tiện
          </label>
          <input
            type="text"
            value={form.airline}
            onChange={(e) => onChange("airline", e.target.value)}
            placeholder="VD: Vietnam Airlines"
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Chuyến đi
          </label>
          <input
            type="text"
            value={form.flightOut}
            onChange={(e) => onChange("flightOut", e.target.value)}
            placeholder="VD: VN123 (08:30)"
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Chuyến về
          </label>
          <input
            type="text"
            value={form.flightBack}
            onChange={(e) => onChange("flightBack", e.target.value)}
            placeholder="VD: VN124 (18:00)"
            className="w-full h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#606060] mb-1">
            Hạng sao khách sạn &amp; Trạng thái
          </label>
          <div className="flex gap-2">
            <select
              value={form.hotelStar}
              onChange={(e) => onChange("hotelStar", Number(e.target.value))}
              className="w-24 h-10 px-2 rounded-lg border border-[#D5D5D5] bg-white text-sm"
            >
              {[3, 4, 5].map((s) => (
                <option key={s} value={s}>
                  {s} sao
                </option>
              ))}
            </select>
            <select
              value={form.status}
              onChange={(e) =>
                onChange(
                  "status",
                  e.target.value === "INACTIVE" ? "INACTIVE" : "ACTIVE"
                )
              }
              className="flex-1 h-10 px-2 rounded-lg border border-[#D5D5D5] bg-white text-sm"
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Tạm dừng</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#E0E0E0]">
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#202224]">Giá gốc (VNĐ)</p>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={0}
              value={form.priceAdult}
              onChange={(e) => onChange("priceAdult", Number(e.target.value))}
              placeholder="NL"
              title="Giá gốc Người lớn"
              className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.priceChild}
              onChange={(e) => onChange("priceChild", Number(e.target.value))}
              placeholder="TE"
              title="Giá gốc Trẻ em"
              className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.priceBaby}
              onChange={(e) => onChange("priceBaby", Number(e.target.value))}
              placeholder="EB"
              title="Giá gốc Em bé"
              className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#202224]">Giá bán mới (VNĐ)</p>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={0}
              value={form.priceNewAdult}
              onChange={(e) =>
                onChange("priceNewAdult", Number(e.target.value))
              }
              placeholder="NL"
              title="Giá mới Người lớn"
              className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.priceNewChild}
              onChange={(e) =>
                onChange("priceNewChild", Number(e.target.value))
              }
              placeholder="TE"
              title="Giá mới Trẻ em"
              className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.priceNewBaby}
              onChange={(e) => onChange("priceNewBaby", Number(e.target.value))}
              placeholder="EB"
              title="Giá mới Em bé"
              className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#202224]">
            Số chỗ (NL / TE / EB) &amp; Phụ thu P.Đơn
          </p>
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              min={0}
              value={form.stockAdult}
              onChange={(e) => onChange("stockAdult", Number(e.target.value))}
              title="Số chỗ Người lớn"
              className="h-9 px-2 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.stockChild}
              onChange={(e) => onChange("stockChild", Number(e.target.value))}
              title="Số chỗ Trẻ em"
              className="h-9 px-2 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.stockBaby}
              onChange={(e) => onChange("stockBaby", Number(e.target.value))}
              title="Số chỗ Em bé"
              className="h-9 px-2 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
            <input
              type="number"
              min={0}
              value={form.singleRoomSurcharge}
              onChange={(e) =>
                onChange("singleRoomSurcharge", Number(e.target.value))
              }
              title="Phụ thu phòng đơn (VNĐ)"
              className="h-9 px-2 rounded-lg border border-[#D5D5D5] bg-white text-xs"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-4 rounded-lg border border-[#D5D5D5] bg-white text-xs font-semibold text-[#202224]"
        >
          Hủy
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-5 rounded-lg bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{editingId ? "Lưu cập nhật" : "Tạo lịch khởi hành"}</span>
        </button>
      </div>
    </form>
  );
}
