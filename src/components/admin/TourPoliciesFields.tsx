"use client";

export interface TourPoliciesFieldsProps {
  inclusionsText: string;
  exclusionsText: string;
  pickupPointsText: string;
  visaNotes: string;
  onInclusionsChange: (val: string) => void;
  onExclusionsChange: (val: string) => void;
  onPickupPointsChange: (val: string) => void;
  onVisaNotesChange: (val: string) => void;
}

export function linesToStringArray(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 30);
}

export function stringArrayToLines(arr: unknown): string {
  if (!Array.isArray(arr)) return "";
  return arr
    .map((v) => String(v || "").trim())
    .filter(Boolean)
    .join("\n");
}

export function TourPoliciesFields({
  inclusionsText,
  exclusionsText,
  pickupPointsText,
  visaNotes,
  onInclusionsChange,
  onExclusionsChange,
  onPickupPointsChange,
  onVisaNotesChange,
}: TourPoliciesFieldsProps) {
  return (
    <div className="space-y-4 rounded-xl border border-[#E0E0E0] bg-[#FCFDFD] p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-bold text-[#202224]">
          Chính sách dịch vụ, Điểm đón &amp; Lưu ý Visa (Riêng theo Tour)
        </h2>
        <p className="text-xs text-[#606060] mt-0.5">
          Mỗi dòng tương ứng với 1 mục hiển thị trên trang chi tiết Tour. Để
          trống sẽ dùng mẫu chuẩn mặc định của hệ thống.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor="tour-inclusions"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Giá tour bao gồm (mỗi dòng 1 mục)
          </label>
          <textarea
            id="tour-inclusions"
            rows={5}
            value={inclusionsText}
            onChange={(e) => onInclusionsChange(e.target.value)}
            placeholder={
              "Vé máy bay khứ hồi kèm hành lý ký gửi\nKhách sạn 4 sao tiêu chuẩn 2 khách/phòng\nCác bữa ăn chính theo chương trình..."
            }
            className="w-full p-3.5 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="tour-exclusions"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Giá tour không bao gồm (mỗi dòng 1 mục)
          </label>
          <textarea
            id="tour-exclusions"
            rows={5}
            value={exclusionsText}
            onChange={(e) => onExclusionsChange(e.target.value)}
            placeholder={
              "Chi phí cá nhân, đồ uống ngoài thực đơn\nPhụ thu phòng đơn\nThuế GTGT (VAT) nếu không yêu cầu xuất hóa đơn..."
            }
            className="w-full p-3.5 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="tour-pickup-points"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Điểm đón / Tập trung (mỗi dòng 1 điểm)
          </label>
          <textarea
            id="tour-pickup-points"
            rows={4}
            value={pickupPointsText}
            onChange={(e) => onPickupPointsChange(e.target.value)}
            placeholder={
              "05:30 — Sân bay Quốc tế Nội Bài (Cổng D2)\n06:00 — Nhà Hát Lớn Hà Nội..."
            }
            className="w-full p-3.5 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="tour-visa-notes"
            className="block text-sm font-semibold text-[#606060] mb-2"
          >
            Lưu ý Visa / Hộ chiếu &amp; Giấy tờ tùy thân
          </label>
          <textarea
            id="tour-visa-notes"
            rows={4}
            value={visaNotes}
            onChange={(e) => onVisaNotesChange(e.target.value)}
            placeholder="VD: Hộ chiếu còn hạn tối thiểu 6 tháng kể từ ngày kết thúc tour. Trẻ em dưới 14 tuổi mang theo giấy khai sinh bản sao trích lục..."
            className="w-full p-3.5 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>
      </div>
    </div>
  );
}
