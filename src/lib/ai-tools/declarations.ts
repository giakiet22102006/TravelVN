import type { Interactions } from "@google/genai";

export const GEMINI_TOOL_DECLARATIONS: Interactions.Tool[] = [
  {
    type: "function",
    name: "search_tours",
    description:
      "Tìm kiếm và lọc danh sách tour đang mở bán từ cơ sở dữ liệu thật theo từ khóa điểm đến, chủ đề (biển/núi/nước ngoài/trong nước), ngân sách tối đa/người, điểm khởi hành hoặc tour giảm giá.",
    parameters: {
      type: "object",
      properties: {
        keyword: {
          type: "string",
          description:
            "Từ khóa địa điểm, tên tour hoặc mã tour (vd: Phú Quốc, Nhật Bản, SaPa, Đà Nẵng).",
        },
        themeTag: {
          type: "string",
          enum: [
            "bien",
            "nui",
            "nuoc-ngoai",
            "trong-nuoc",
            "mien-bac",
            "mien-trung",
            "mien-nam",
            "tat-ca",
          ],
          description:
            "Phân loại chủ đề/khu vực: 'bien' cho tour biển đảo, 'nui' cho tour núi cao nguyên, 'nuoc-ngoai' cho tour quốc tế, 'trong-nuoc' cho tour nội địa, 'mien-bac'/'mien-trung'/'mien-nam' theo vùng miền.",
        },
        maxPriceVND: {
          type: "number",
          description:
            "Ngân sách tối đa mỗi khách tính bằng VNĐ (vd: dưới 5 triệu -> 5000000).",
        },
        minPriceVND: {
          type: "number",
          description: "Ngân sách tối thiểu tính bằng VNĐ.",
        },
        departureLocation: {
          type: "string",
          description: "Nơi khởi hành (vd: Hà Nội, Hồ Chí Minh, Đà Nẵng).",
        },
        dealOnly: {
          type: "boolean",
          description: "True nếu chỉ tìm tour đang giảm giá.",
        },
        sortBy: {
          type: "string",
          enum: ["price-asc", "price-desc", "rating-desc", "discount-desc"],
        },
        limit: {
          type: "number",
          description: "Số lượng tour tối đa trả về (1-8).",
        },
      },
    },
  },
  {
    type: "function",
    name: "find_departures_with_quote",
    description:
      "Tìm đợt khởi hành còn chỗ và TÍNH BÁO GIÁ TRỌN NHÓM chính xác cho số lượng Người lớn, Trẻ em, Em bé và Phòng đơn (kèm lọc theo tổng ngân sách nhóm, điểm đi, tháng khởi hành YYYY-MM). Luôn gọi tool này khi khách hỏi cho gia đình/nhóm người hoặc hỏi tổng chi phí đoàn.",
    parameters: {
      type: "object",
      properties: {
        keyword: {
          type: "string",
          description: "Từ khóa địa điểm hoặc tên tour.",
        },
        themeTag: {
          type: "string",
          enum: [
            "bien",
            "nui",
            "nuoc-ngoai",
            "trong-nuoc",
            "mien-bac",
            "mien-trung",
            "mien-nam",
            "tat-ca",
          ],
        },
        adults: {
          type: "number",
          description: "Số lượng người lớn (mặc định 1).",
        },
        children: {
          type: "number",
          description: "Số lượng trẻ em (5-11 tuổi, mặc định 0).",
        },
        babies: {
          type: "number",
          description: "Số lượng em bé (<5 tuổi, mặc định 0).",
        },
        singleRooms: {
          type: "number",
          description: "Số lượng phòng đơn phụ thu (mặc định 0).",
        },
        maxTotalBudgetVND: {
          type: "number",
          description: "Tổng ngân sách tối đa cho cả nhóm tính bằng VNĐ.",
        },
        departureLocation: {
          type: "string",
          description: "Điểm khởi hành (vd: Hà Nội, Hồ Chí Minh, Đà Nẵng).",
        },
        departureMonth: {
          type: "string",
          description: "Tháng khởi hành dạng YYYY-MM (vd: 2026-06).",
        },
        limit: {
          type: "number",
          description: "Số lượng phương án tối đa (1-6).",
        },
      },
    },
  },
  {
    type: "function",
    name: "compare_tours",
    description:
      "So sánh song song 2 đến 4 tour theo mã tour hoặc slug (giá người lớn/trẻ em, thời lượng, hạng khách sạn, phương tiện, điểm khởi hành, đánh giá, tiện ích).",
    parameters: {
      type: "object",
      properties: {
        tourCodesOrSlugs: {
          type: "array",
          items: { type: "string" },
          description:
            "Danh sách 2-4 mã tour, slug hoặc tên tour cần so sánh.",
        },
      },
      required: ["tourCodesOrSlugs"],
    },
  },
  {
    type: "function",
    name: "get_tour_details",
    description:
      "Lấy thông tin chi tiết đầy đủ của 1 tour cụ thể bao gồm lịch trình từng ngày (Ngày 1, Ngày 2, Ngày 3...), giá người lớn/trẻ em/em bé, số chỗ còn lại, ngày khởi hành. Luôn gọi hàm này khi người dùng hỏi chi tiết hoặc lịch trình của tour đang xem hay một mã/tên tour cụ thể.",
    parameters: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Slug của tour (vd: kham-pha-nhat-ban-tokyo-phu-si-kyoto).",
        },
        code: {
          type: "string",
          description: "Mã tour (vd: TOUR00005).",
        },
        keyword: {
          type: "string",
          description: "Tên tour hoặc từ khóa nhận diện nếu không có slug/code.",
        },
      },
    },
  },
  {
    type: "function",
    name: "get_promotions_and_policies",
    description:
      "Lấy danh sách mã giảm giá đang hoạt động (như TOUR2026, GIAM10...), chính sách hoàn/hủy/đổi lịch khởi hành, phương thức thanh toán và thông tin liên hệ hỗ trợ chính thức của VN.TRAVEL.",
    parameters: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          enum: ["coupons", "cancellation", "payment", "all"],
          description: "Chủ đề cần tra cứu.",
        },
      },
    },
  },
  {
    type: "function",
    name: "get_my_orders",
    description:
      "Tra cứu đơn đặt tour của chính khách hàng đang đăng nhập hiện tại. Tuyệt đối không dùng để tra cứu đơn của người khác.",
    parameters: {
      type: "object",
      properties: {
        orderCode: {
          type: "string",
          description: "Mã đơn hàng cụ thể nếu khách cung cấp (không bắt buộc).",
        },
      },
    },
  },
];
