import { formatCurrencyVND, slugify } from "@/lib/format";
import type { ClientUserPublic } from "@/lib/client-auth";
import type {
  AssistantChatResponse,
  AssistantTourContext,
  ExtractedIntent,
} from "@/lib/ai/types";
import {
  DESTINATION_CUES,
  extractVietnameseIntent,
  scoreTourForQuery,
} from "@/lib/ai/intent-scoring";
import {
  type AssistantPageContext,
  executeCompareTours,
  executeFindDeparturesWithQuote,
  executeGetMyOrders,
  executeGetPromotionsAndPolicies,
  executeGetTourDetails,
} from "@/lib/ai-tools";

async function handleCouponOrPolicyFallback(
  normalizedQuery: string
): Promise<AssistantChatResponse | null> {
  const asksCoupons =
    normalizedQuery.includes("ma giam") ||
    normalizedQuery.includes("khuyen mai") ||
    normalizedQuery.includes("voucher") ||
    normalizedQuery.includes("coupon") ||
    normalizedQuery.includes("tour2026") ||
    normalizedQuery.includes("giam10");

  if (asksCoupons) {
    const info = await executeGetPromotionsAndPolicies({ topic: "coupons" });
    const lines = (info.coupons || []).map(
      (c) => `- **${c.code}**: ${c.description}`
    );
    return {
      reply: `Hiện VN.TRAVEL đang áp dụng các mã giảm giá sau (nhập tại trang Giỏ hàng /cart):\n\n${lines.join("\n")}`,
      recommendedTours: [],
      source: "heuristic",
    };
  }

  const asksPolicy =
    normalizedQuery.includes("hoan") ||
    normalizedQuery.includes("huy") ||
    normalizedQuery.includes("doi lich") ||
    normalizedQuery.includes("chinh sach") ||
    normalizedQuery.includes("thanh toan");

  if (!asksPolicy) return null;

  const info = await executeGetPromotionsAndPolicies({ topic: "all" });
  const cancel = info.policies.find((p) => p.id === "cancellation");
  const payment = info.policies.find((p) => p.id === "payment");
  const parts: string[] = [];

  if (cancel) {
    parts.push(
      `${cancel.title}:\n${cancel.rules.slice(0, 4).map((r) => `- ${r}`).join("\n")}`
    );
  }
  if (payment && normalizedQuery.includes("thanh toan")) {
    parts.push(
      `${payment.title}:\n${payment.rules.map((r) => `- ${r}`).join("\n")}`
    );
  }

  return {
    reply: `${parts.join("\n\n")}\n\nXem chi tiết tại /terms hoặc gọi hotline ${info.supportContact.hotline}.`,
    recommendedTours: [],
    source: "heuristic",
  };
}

async function handleOrdersFallback(
  currentUser: ClientUserPublic | null
): Promise<AssistantChatResponse> {
  const orderRes = await executeGetMyOrders({}, currentUser);
  if (!orderRes.authenticated) {
    return {
      reply:
        orderRes.message ||
        "Vui lòng đăng nhập tại /login để xem đơn đặt tour của bạn.",
      recommendedTours: [],
      source: "heuristic",
    };
  }
  if (!orderRes.orders || orderRes.orders.length === 0) {
    return {
      reply: "Tài khoản của bạn hiện chưa có đơn đặt tour nào.",
      recommendedTours: [],
      source: "heuristic",
    };
  }
  const summary = orderRes.orders
    .map(
      (o) =>
        `- Mã ${o.code}: ${formatCurrencyVND(o.total)} (${o.status}, ${o.paymentStatus})`
    )
    .join("\n");
  return {
    reply: `Các đơn đặt tour gần nhất của bạn:\n${summary}`,
    recommendedTours: [],
    source: "heuristic",
  };
}

async function handleCurrentTourFallback(
  normalizedQuery: string,
  tourSlug: string
): Promise<AssistantChatResponse | null> {
  const detail = await executeGetTourDetails({ slug: tourSlug });
  if (!detail.found || !detail.tour) return null;

  const t = detail.tour;
  const dayMatch = normalizedQuery.match(/ngay\s*(\d+)/);
  if (dayMatch) {
    const dayNum = Number(dayMatch[1]);
    const dayItem = t.schedules.find((s) => s.day === dayNum);
    if (dayItem) {
      return {
        reply: `Lịch trình Ngày ${dayNum} của **${t.name}** (${t.code}):\n- **${dayItem.title}**: ${dayItem.description}`,
        recommendedTours: detail.tourContext ? [detail.tourContext] : [],
        source: "heuristic",
      };
    }
  }

  const scheduleLines = t.schedules
    .map((s) => `- **${s.title}**: ${s.description}`)
    .join("\n");
  const infoBlock = t.information ? `\n\n**Điểm nổi bật:** ${t.information}` : "";
  const scheduleBlock = scheduleLines
    ? `\n\n**Tóm tắt lịch trình ${t.schedules.length} ngày:**\n${scheduleLines}`
    : "";

  return {
    reply: `**${t.name}** (${t.code}) — Giá người lớn: **${formatCurrencyVND(t.priceAdultVND)}**, thời lượng **${t.duration}**, phương tiện **${t.vehicle || "đang cập nhật"}**.${infoBlock}${scheduleBlock}`,
    recommendedTours: detail.tourContext ? [detail.tourContext] : [],
    source: "heuristic",
  };
}

function handleGroupQuoteFallback(
  intent: ExtractedIntent,
  tours: AssistantTourContext[]
): AssistantChatResponse | null {
  const quoteRes = executeFindDeparturesWithQuote(
    {
      keyword: intent.keyword,
      themeTag: intent.themeTag,
      adults: intent.adults,
      children: intent.children,
      babies: intent.babies,
      singleRooms: intent.singleRooms,
      maxTotalBudgetVND: intent.maxBudgetVND ?? undefined,
      departureLocation: intent.departureLocation,
      departureMonth: intent.departureMonth,
      limit: 3,
    },
    tours
  );
  if (quoteRes.quotes.length === 0) return null;

  const paxLabel = [
    `${intent.adults} người lớn`,
    intent.children > 0 ? `${intent.children} trẻ em` : "",
    intent.babies > 0 ? `${intent.babies} em bé` : "",
    intent.singleRooms > 0 ? `${intent.singleRooms} phòng đơn` : "",
  ]
    .filter(Boolean)
    .join(", ");

  const lines = quoteRes.quotes.map(
    (q, idx) =>
      `${idx + 1}. **${q.name}** (${q.code}) — **Tổng nhóm: ${formatCurrencyVND(q.quoteTotalVND)}**\n   Khởi hành ${q.departureDate} từ ${q.departureLocation} (${q.duration}, còn ${q.remainingAdultStock} chỗ NL)`
  );

  const budgetNote = intent.maxBudgetVND
    ? ` trong ngân sách dưới **${formatCurrencyVND(intent.maxBudgetVND)}**`
    : "";

  return {
    reply: `Mình đã tính báo giá trọn gói cho đoàn **${paxLabel}**${budgetNote}:\n\n${lines.join("\n")}\n\nBạn có thể bấm **"Thêm vào giỏ"** ngay trên thẻ tour bên dưới để giữ đúng số lượng khách này nhé!`,
    recommendedTours: quoteRes.matchedContexts,
    source: "heuristic",
  };
}

const CURRENT_TOUR_CUES = [
  "tour nay",
  "dang xem",
  "lich trinh",
  "gia bao nhieu",
  "may ngay",
  "noi bat",
  "tom tat",
  "bao gom",
  "diem nhan",
  "ngay ",
];

function handleCompareFallback(
  userMessage: string,
  normalizedQuery: string,
  tours: AssistantTourContext[]
): AssistantChatResponse | null {
  const codeMatches = userMessage.toUpperCase().match(/\bTOUR\d+\b/g) || [];
  const destMatches = DESTINATION_CUES.filter((kw) =>
    normalizedQuery.includes(kw)
  );
  const compareInputs = [...codeMatches, ...destMatches];
  const fallbackTargets =
    compareInputs.length >= 2
      ? compareInputs
      : tours.slice(0, 2).map((t) => t.code);

  const compareRes = executeCompareTours(
    { tourCodesOrSlugs: fallbackTargets },
    tours
  );
  if (compareRes.foundCount === 0) return null;

  return {
    reply: `Dưới đây là bảng so sánh nhanh ${compareRes.foundCount} hành trình phù hợp:\n\n${compareRes.comparisonText}`,
    recommendedTours: compareRes.matchedContexts,
    source: "heuristic",
  };
}

function formatFallbackTourLine(t: AssistantTourContext, idx: number): string {
  const price = t.priceNewAdult > 0 ? t.priceNewAdult : t.priceAdult;
  const locs = Array.isArray(t.locations)
    ? (t.locations as string[]).join(", ")
    : "Hà Nội";
  const ratingText =
    (t.reviewCount ?? 0) > 0
      ? `${t.ratingAvg ?? 5}★ (${t.reviewCount} đánh giá)`
      : "Tour mới";
  return `${idx + 1}. ${t.name} — ${formatCurrencyVND(price)}/khách (${t.time}, khởi hành ${locs}, ${ratingText})`;
}

export async function runDeterministicFallback(
  userMessage: string,
  tours: AssistantTourContext[],
  pageContext?: AssistantPageContext,
  currentUser?: ClientUserPublic | null
): Promise<AssistantChatResponse> {
  const normalizedQuery = slugify(userMessage).replace(/-/g, " ");
  const intent = extractVietnameseIntent(normalizedQuery);

  const promoOrPolicy = await handleCouponOrPolicyFallback(normalizedQuery);
  if (promoOrPolicy) return promoOrPolicy;

  if (
    normalizedQuery.includes("don hang") ||
    normalizedQuery.includes("booking") ||
    normalizedQuery.includes("don dat")
  ) {
    return handleOrdersFallback(currentUser ?? null);
  }

  if (intent.wantsCompare) {
    const compareRes = handleCompareFallback(userMessage, normalizedQuery, tours);
    if (compareRes) return compareRes;
  }

  const asksCurrentTour =
    pageContext?.pageType === "tour-detail" &&
    Boolean(pageContext.tourSlug) &&
    CURRENT_TOUR_CUES.some((cue) => normalizedQuery.includes(cue));

  if (asksCurrentTour && pageContext?.tourSlug) {
    const currentTourRes = await handleCurrentTourFallback(
      normalizedQuery,
      pageContext.tourSlug
    );
    if (currentTourRes) return currentTourRes;
  }

  if (intent.hasGroupIntent) {
    const quoteFallback = handleGroupQuoteFallback(intent, tours);
    if (quoteFallback) return quoteFallback;
  }

  const ranked = [...tours]
    .map((tour) => ({
      tour,
      score: scoreTourForQuery(tour, normalizedQuery, intent.maxBudgetVND),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const priceA = a.tour.priceNewAdult || a.tour.priceAdult;
      const priceB = b.tour.priceNewAdult || b.tour.priceAdult;
      return priceA - priceB;
    });

  const strictlyMatched = ranked
    .filter((item) => item.score > 0)
    .slice(0, 3)
    .map((i) => i.tour);

  if (strictlyMatched.length === 0) {
    return {
      reply: `Hiện VN.TRAVEL chưa có tour khớp hoàn toàn với yêu cầu "${userMessage.trim()}". Bạn thử nới rộng ngân sách hoặc xem tất cả tour tại /tours nhé!`,
      recommendedTours: [],
      source: "heuristic",
    };
  }

  const lines = strictlyMatched.map(formatFallbackTourLine);

  return {
    reply: `Mình tìm thấy ${strictlyMatched.length} hành trình phù hợp nhất cho nhu cầu "${userMessage.trim()}" của bạn:\n\n${lines.join("\n")}\n\nBạn bấm trực tiếp vào thẻ tour bên dưới để xem lịch trình hoặc thêm vào giỏ nhé!`,
    recommendedTours: strictlyMatched,
    source: "heuristic",
  };
}
