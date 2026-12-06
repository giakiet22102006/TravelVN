"use client";

export interface TourMetaFieldsProps {
  durationDays: number;
  hotelStar: number;
  singleRoomSurcharge: number;
  tagsInput: string;
  hasDepartures?: boolean;
  onDurationDaysChange: (value: number) => void;
  onHotelStarChange: (value: number) => void;
  onSingleRoomSurchargeChange: (value: number) => void;
  onTagsInputChange: (value: string) => void;
}

function parsePreviewTags(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    )
  ).slice(0, 20);
}

export function TourMetaFields({
  durationDays,
  hotelStar,
  singleRoomSurcharge,
  tagsInput,
  hasDepartures = false,
  onDurationDaysChange,
  onHotelStarChange,
  onSingleRoomSurchargeChange,
  onTagsInputChange,
}: TourMetaFieldsProps) {
  const previewTags = parsePreviewTags(tagsInput);

  return (
    <div className="space-y-4 rounded-xl border border-[#E0E0E0] bg-[#FCFDFD] p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-bold text-[#202224]">
          Thuộc tính hiển thị &amp; Bộ lọc Storefront
        </h2>
        <p className="text-xs text-[#606060] mt-0.5">
          Dùng cho bộ lọc thời lượng, tiêu chuẩn khách sạn, phụ thu phòng đơn và
          gợi ý tìm kiếm trên trang khách hàng.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <label
            htmlFor="tour-duration-days"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Số ngày (Duration)
          </label>
          <input
            id="tour-duration-days"
            type="number"
            min={1}
            max={60}
            value={durationDays}
            onChange={(e) =>
              onDurationDaysChange(
                Math.max(1, Math.min(60, Number(e.target.value) || 1))
              )
            }
            className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="tour-hotel-star"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Hạng sao khách sạn
          </label>
          <select
            id="tour-hotel-star"
            value={hotelStar}
            onChange={(e) => onHotelStarChange(Number(e.target.value))}
            className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <option key={star} value={star}>
                {star} sao
              </option>
            ))}
          </select>
          {hasDepartures && (
            <p className="text-[11px] text-[#606060] mt-1">
              Sẽ ưu tiên đồng bộ theo lịch khởi hành đang hoạt động.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="tour-single-room-surcharge"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Phụ thu phòng đơn (VNĐ)
          </label>
          <input
            id="tour-single-room-surcharge"
            type="number"
            min={0}
            step={50000}
            value={singleRoomSurcharge}
            onChange={(e) =>
              onSingleRoomSurchargeChange(
                Math.max(0, Number(e.target.value) || 0)
              )
            }
            className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
          {hasDepartures && (
            <p className="text-[11px] text-[#606060] mt-1">
              Sẽ ưu tiên đồng bộ theo lịch khởi hành đang hoạt động.
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="tour-tags"
          className="block text-sm font-semibold text-[#606060] mb-2"
        >
          Thẻ phân loại (Tags, ngăn cách bằng dấu phẩy)
        </label>
        <input
          id="tour-tags"
          type="text"
          value={tagsInput}
          onChange={(e) => onTagsInputChange(e.target.value)}
          placeholder="Ví dụ: biển đảo, gia đình, nghỉ dưỡng, cao cấp"
          className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
        />
        {previewTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {previewTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EAF2FF] text-[#4880FF]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
