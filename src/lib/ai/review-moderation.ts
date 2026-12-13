import { slugify } from "@/lib/format";
import { callGeminiJson, getGeminiApiKey } from "@/lib/ai/gemini-client";
import type { ModerationResult, SentimentLabel } from "@/lib/ai/types";

const BLOCKED_PHRASES_DIACRITIC = [
  "địt",
  "đụ mẹ",
  "lồn",
  "buồi",
  "cặc",
  "đéo",
  "óc chó",
  "ngu xuẩn",
  "chó đẻ",
  "lừa đảo bịp bợm",
  "nhà cái",
  "cá độ",
  "tài xỉu",
  "vay tiền nóng",
  "lô đề",
];

const BLOCKED_NORMALIZED_PHRASES = [
  "nha cai",
  "ca do",
  "tai xiu",
  "vay tien nong",
  "lua dao bip bom",
  "oc cho",
];

const BLOCKED_TOKEN_REGEX =
  /\b(fuck|shit|bitch|asshole|dick|pussy|bet88|kubet|jun88|hi88|789bet|vkl|vcl|dm|dcm|dkm|vl)\b/i;

const URL_SPAM_REGEX = /(https?:\/\/\S+|www\.\S+\.[a-z]{2,})/i;
const REPEATED_CHAR_REGEX = /(.)\1{7,}/;

const POSITIVE_CUES = [
  "tuyet voi",
  "hai long",
  "nhiet tinh",
  "chu dao",
  "dep",
  "sach se",
  "dung gio",
  "ngon",
  "xung dang",
  "vui",
  "an tuong",
];

const NEGATIVE_CUES = [
  "te",
  "kem",
  "that vong",
  "chan",
  "do",
  "ban",
  "tre gio",
  "dat",
  "khong hai long",
];

function blockedResult(reason: string): ModerationResult {
  return {
    allowed: false,
    reason,
    sentiment: "NEGATIVE",
    source: "heuristic",
  };
}

function runHeuristicModeration(
  comment: string,
  rating: number
): ModerationResult {
  const trimmed = comment.trim();
  const lower = trimmed.toLowerCase();

  if (URL_SPAM_REGEX.test(trimmed)) {
    return blockedResult(
      "Bình luận không được chứa liên kết quảng cáo hoặc website bên ngoài."
    );
  }

  if (REPEATED_CHAR_REGEX.test(trimmed)) {
    return blockedResult(
      "Nội dung có dấu hiệu spam ký tự lặp lại. Vui lòng viết đánh giá chân thực hơn."
    );
  }

  if (BLOCKED_PHRASES_DIACRITIC.some((phrase) => lower.includes(phrase))) {
    return blockedResult(
      "AI kiểm duyệt phát hiện ngôn từ không phù hợp hoặc mang tính xúc phạm/spam. Vui lòng điều chỉnh câu chữ lịch sự hơn."
    );
  }

  const normalizedWords = slugify(trimmed).replace(/-/g, " ");
  const hasBlockedToken =
    BLOCKED_TOKEN_REGEX.test(lower) ||
    BLOCKED_TOKEN_REGEX.test(normalizedWords) ||
    BLOCKED_NORMALIZED_PHRASES.some((p) => normalizedWords.includes(p));

  if (hasBlockedToken) {
    return blockedResult(
      "AI kiểm duyệt phát hiện ngôn từ thô tục hoặc nội dung quảng cáo spam. Vui lòng viết đánh giá văn minh hơn."
    );
  }

  let posScore = POSITIVE_CUES.filter((c) => normalizedWords.includes(c)).length;
  let negScore = NEGATIVE_CUES.filter((c) => normalizedWords.includes(c)).length;
  if (rating >= 4) posScore += 2;
  else if (rating <= 2) negScore += 2;

  let sentiment: SentimentLabel = "NEUTRAL";
  if (posScore > negScore) sentiment = "POSITIVE";
  else if (negScore > posScore) sentiment = "NEGATIVE";

  return {
    allowed: true,
    sentiment,
    source: "heuristic",
  };
}

/**
 * AI Auto-Moderation: blocks profanity, hate speech, external link spam, and classifies review sentiment.
 * Runs deterministic pre-checks immediately, then refines via Gemini Interactions API if GEMINI_API_KEY is configured.
 */
const MODERATION_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    allowed: { type: "boolean" },
    reason: { type: "string" },
    sentiment: { type: "string", enum: ["POSITIVE", "NEUTRAL", "NEGATIVE"] },
  },
  required: ["allowed", "sentiment"],
};

export async function moderateReviewContent(
  comment: string,
  rating: number
): Promise<ModerationResult> {
  const localCheck = runHeuristicModeration(comment, rating);
  if (!localCheck.allowed) return localCheck;
  if (!getGeminiApiKey()) return localCheck;

  const aiResponse = await callGeminiJson<{
    allowed: boolean;
    reason?: string;
    sentiment?: string;
  }>(
    JSON.stringify({ rating, comment }),
    `Bạn là hệ thống AI kiểm duyệt đánh giá tour du lịch cho TravelVN (VN.TRAVEL).
Kiểm tra bình luận khách hàng:
- Chặn (allowed: false) nếu chứa ngôn từ thô tục, chửi bới, công kích cá nhân, kỳ thị, quảng cáo cờ bạc/tín dụng đen/spam link, hoặc chữ vô nghĩa.
- Cho phép (allowed: true) các lời góp ý/phê bình lịch sự dù chấm ít sao (ví dụ: chê xe cũ, lịch trình hơi gấp).
Trả về JSON: { "allowed": boolean, "reason": "lý do tiếng Việt ngắn gọn nếu false", "sentiment": "POSITIVE" | "NEUTRAL" | "NEGATIVE" }.`,
    12000,
    MODERATION_RESPONSE_SCHEMA
  );

  if (!aiResponse || typeof aiResponse.allowed !== "boolean") {
    return localCheck;
  }

  const sentiment: SentimentLabel =
    aiResponse.sentiment === "NEGATIVE" ||
    aiResponse.sentiment === "NEUTRAL" ||
    aiResponse.sentiment === "POSITIVE"
      ? aiResponse.sentiment
      : localCheck.sentiment;

  return {
    allowed: aiResponse.allowed,
    reason: aiResponse.allowed
      ? undefined
      : aiResponse.reason ||
        "Nội dung chưa phù hợp tiêu chuẩn cộng đồng của VN.TRAVEL. Vui lòng chỉnh sửa lại.",
    sentiment,
    source: "gemini",
  };
}
