import type { AssistantTourContext } from "@/lib/ai";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tours?: AssistantTourContext[];
  source?: "gemini" | "heuristic" | "guardrail";
}

export const STORAGE_MESSAGES_KEY = "vntravel_ai_chat_messages_v1";
export const STORAGE_OPEN_KEY = "vntravel_ai_chat_open_v1";

export const QUICK_PROMPTS = [
  "Gia đình 2 người lớn 1 trẻ em đi biển dưới 15 triệu",
  "Tour biển dưới 5 triệu",
  "Tour khởi hành từ Hà Nội",
  "Tour được đánh giá cao nhất",
];

export const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Xin chào! Mình là Trợ lý Du lịch AI của VN.TRAVEL. Bạn đang muốn tìm tour theo ngân sách, báo giá nhóm gia đình hay so sánh hành trình nào?",
};
