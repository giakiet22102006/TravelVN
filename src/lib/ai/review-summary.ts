import { slugify } from "@/lib/format";
import { callGeminiJson, getGeminiApiKey } from "@/lib/ai/gemini-client";
import type { ReviewSummaryInput, TourAiReviewSummary } from "@/lib/ai/types";

const PRO_ASPECT_MATCHERS: Array<{ keywords: string[]; label: string }> = [
  {
    keywords: ["huong dan vien", "hdv", "nhiet tinh", "chu dao", "tan tam"],
    label: "Hướng dẫn viên nhiệt tình, hỗ trợ đoàn chu đáo suốt tuyến",
  },
  {
    keywords: ["khach san", "resort", "phong", "sach", "tien nghi", "view"],
    label: "Chỗ nghỉ & khách sạn sạch sẽ, vị trí thuận tiện",
  },
  {
    keywords: ["lich trinh", "hop ly", "dung gio", "diem tham quan", "hap dan"],
    label: "Lịch trình sắp xếp khoa học, đúng giờ, đi được nhiều điểm nổi bật",
  },
  {
    keywords: ["an uong", "bua an", "do an", "ngon", "hai san", "dac san"],
    label: "Thực đơn bữa ăn phong phú, hợp khẩu vị vùng miền",
  },
  {
    keywords: ["xe", "di chuyen", "tai xe", "an toan", "em ai", "may bay"],
    label: "Phương tiện di chuyển đời mới, tài xế cẩn thận và đúng lịch",
  },
  {
    keywords: ["gia", "xung dang", "uu dai", "hop ly", "tiet kiem"],
    label: "Chi phí hợp lý so với chất lượng dịch vụ trọn gói",
  },
];

const CON_ASPECT_MATCHERS: Array<{ keywords: string[]; label: string }> = [
  {
    keywords: ["gap", "hoi voi", "di chuyen nhieu", "met", "day dac"],
    label: "Một số khung giờ di chuyển hơi dày, lịch trình khá nhanh",
  },
  {
    keywords: ["dong", "xep hang", "cho doi", "mua cao diem"],
    label: "Điểm tham quan có thể đông vào cuối tuần hoặc mùa cao điểm",
  },
  {
    keywords: ["thoi tiet", "mua", "nang", "nong", "lanh"],
    label: "Trải nghiệm tham quan ngoài trời phụ thuộc phần nào vào thời tiết",
  },
  {
    keywords: ["thuc don", "an uong", "hoi it", "nhat", "khau vi"],
    label: "Khẩu vị một vài bữa ăn địa phương có thể chưa hợp với tất cả du khách",
  },
];

function matchAspects(
  corpus: string,
  matchers: Array<{ keywords: string[]; label: string }>,
  maxItems: number
): string[] {
  const matched: string[] = [];
  for (const matcher of matchers) {
    if (matcher.keywords.some((kw) => corpus.includes(kw))) {
      matched.push(matcher.label);
    }
    if (matched.length >= maxItems) break;
  }
  return matched;
}

function buildHeuristicSummary(
  tourName: string,
  reviews: ReviewSummaryInput[]
): TourAiReviewSummary {
  const count = reviews.length;
  const avg = Number((reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1));
  const verifiedCount = reviews.filter((r) => r.isVerifiedBooking).length;
  const highRatings = reviews.filter((r) => r.rating >= 4).length;

  const corpus = reviews.map((r) => slugify(r.comment).replace(/-/g, " ")).join(" | ");

  const pros = matchAspects(corpus, PRO_ASPECT_MATCHERS, 3);
  if (pros.length === 0) {
    pros.push(
      `Tỷ lệ đánh giá tích cực đạt ${Math.round((highRatings / count) * 100)}% (${highRatings}/${count} lượt)`
    );
    if (verifiedCount > 0) {
      pros.push(`Có ${verifiedCount} đánh giá từ khách đã trực tiếp đặt và trải nghiệm tour`);
    }
  }

  const cons = matchAspects(corpus, CON_ASPECT_MATCHERS, 2);
  if (cons.length === 0 && reviews.some((r) => r.rating <= 3)) {
    cons.push(
      "Một số góp ý nhỏ về nhịp độ tham quan hoặc dịch vụ phát sinh theo từng ngày khởi hành"
    );
  }

  const sentimentSummary =
    avg >= 4.5 ? "rất hài lòng" : avg >= 3.8 ? "khá hài lòng" : "có ý kiến trái chiều";

  const verifiedSnippet = verifiedCount > 0 ? ` (${verifiedCount} khách đã xác thực đặt tour)` : "";

  const overview = `Dựa trên ${count} đánh giá từ du khách${verifiedSnippet}, nhìn chung mọi người ${sentimentSummary} với "${tourName}" (điểm trung bình ${avg}/5 sao).`;

  const tips =
    cons.length > 0
      ? "Nên chuẩn bị giày đi bộ thoải mái, xem trước dự báo thời tiết và đặt chỗ sớm 1–2 tuần để chọn khung giờ đẹp."
      : "Tour đang nhận phản hồi ổn định; bạn nên mang theo giấy tờ tùy thân và đặt sớm để giữ suất ưu đãi tốt nhất.";

  return {
    overview,
    pros,
    cons,
    tips,
    updatedAt: new Date().toISOString(),
    reviewCountSnapshot: count,
    source: "heuristic",
  };
}

/**
 * AI Review Summary: synthesizes verified & community reviews into pros, cons, overview and travel tips.
 */
const REVIEW_SUMMARY_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    overview: { type: "string" },
    pros: { type: "array", items: { type: "string" } },
    cons: { type: "array", items: { type: "string" } },
    tips: { type: "string" },
  },
  required: ["overview", "pros", "cons", "tips"],
};

export async function buildTourReviewSummary(
  tourName: string,
  reviews: ReviewSummaryInput[]
): Promise<TourAiReviewSummary | null> {
  if (reviews.length === 0) return null;

  const fallback = buildHeuristicSummary(tourName, reviews);
  if (!getGeminiApiKey()) return fallback;

  const compactReviews = reviews.slice(0, 25).map((r) => ({
    rating: r.rating,
    verified: r.isVerifiedBooking,
    comment: r.comment.slice(0, 400),
  }));

  const aiResult = await callGeminiJson<{
    overview?: string;
    pros?: string[];
    cons?: string[];
    tips?: string;
  }>(
    JSON.stringify({ tourName, reviews: compactReviews }),
    `Bạn là AI phân tích phản hồi khách hàng cho nền tảng du lịch VN.TRAVEL.
Hãy tổng hợp danh sách đánh giá thật dưới đây bằng tiếng Việt tự nhiên, khách quan, ngắn gọn:
- overview: 1–2 câu khái quát mức độ hài lòng chung dựa trên số sao và nội dung nhận xét.
- pros: mảng 2–3 điểm cộng cụ thể được khách khen nhiều nhất.
- cons: mảng 0–2 điểm cần lưu ý hoặc khách góp ý (nếu hầu như không có điểm chê thì để mảng rỗng []).
- tips: 1 câu lời khuyên thực tế cho khách chuẩn bị đi tour này.
Trả về JSON đúng cấu trúc: { "overview": string, "pros": string[], "cons": string[], "tips": string }.`,
    12000,
    REVIEW_SUMMARY_RESPONSE_SCHEMA
  );

  if (!aiResult || !aiResult.overview) {
    return fallback;
  }

  return {
    overview: String(aiResult.overview).trim(),
    pros: Array.isArray(aiResult.pros)
      ? aiResult.pros
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(0, 3)
      : fallback.pros,
    cons: Array.isArray(aiResult.cons)
      ? aiResult.cons
          .map((s) => String(s).trim())
          .filter(Boolean)
          .slice(0, 2)
      : fallback.cons,
    tips: aiResult.tips ? String(aiResult.tips).trim() : fallback.tips,
    updatedAt: new Date().toISOString(),
    reviewCountSnapshot: reviews.length,
    source: "gemini",
  };
}
