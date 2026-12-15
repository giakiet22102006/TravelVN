"use client";

import React from "react";
import { ChevronLeft, Compass, Minus, RotateCcw, Send, X } from "lucide-react";
import { AssistantMessageList } from "./ai-assistant/AssistantMessageList";
import { QUICK_PROMPTS } from "./ai-assistant/types";
import { useAiAssistantChat } from "./ai-assistant/useAiAssistantChat";

export function AiTravelAssistant() {
  const {
    open,
    setOpen,
    minimized,
    setMinimized,
    input,
    setInput,
    loading,
    statusLabel,
    hasStreamedDraft,
    messages,
    addedIds,
    scrollRef,
    activeTourSlug,
    positionClass,
    resetConversation,
    handleQuickAddToCart,
    sendQuestion,
  } = useAiAssistantChat();

  return (
    <div
      className={`fixed z-40 font-lexend-deca transition-[bottom] duration-200 ${positionClass}`}
    >
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý du lịch AI"
          className="fixed bottom-[4.5rem] inset-x-3 sm:static sm:inset-x-auto sm:mb-3 sm:w-[400px] h-[540px] max-h-[75vh] bg-white rounded-[16px] shadow-[0_20px_48px_rgba(22,34,41,0.16)] border border-border-subtle flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-client-primary text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                <Compass className="w-4 h-4" />
              </span>
              <div>
                <p className="text-[14px] font-bold leading-tight">
                  Trợ lý AI VN.TRAVEL
                </p>
                <p className="text-[11px] text-white/80">
                  {activeTourSlug
                    ? "Đang đồng bộ ngữ cảnh tour bạn xem"
                    : "Tư vấn tour, báo giá nhóm & chính sách 24/7"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Làm mới cuộc trò chuyện"
                title="Làm mới cuộc trò chuyện"
                onClick={resetConversation}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Đóng Trợ lý AI"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <AssistantMessageList
            messages={messages}
            addedIds={addedIds}
            loading={loading}
            hasStreamedDraft={hasStreamedDraft}
            statusLabel={statusLabel}
            scrollRef={scrollRef}
            onClose={() => setOpen(false)}
            onQuickAdd={handleQuickAddToCart}
          />

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 bg-white border-t border-border-subtle flex flex-wrap items-center gap-1.5">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(chip)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-client-soft hover:bg-client-primary text-client-primary hover:text-white transition-colors text-left"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-2.5 bg-white border-t border-border-subtle flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi AI: Gia đình 2 NL 1 TE đi biển dưới 15tr..."
              maxLength={500}
              className="flex-1 h-9 px-3 rounded-[8px] border border-border-strong text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/40"
            />
            <button
              type="submit"
              aria-label="Gửi câu hỏi"
              disabled={loading || !input.trim()}
              className="w-9 h-9 rounded-[8px] bg-client-primary hover:bg-client-primary-hover disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {minimized && !open ? (
        <button
          type="button"
          onClick={() => setMinimized(false)}
          aria-label="Hiện nút Trợ lý AI"
          title="Mở lại Trợ lý AI VN.TRAVEL"
          className="h-10 pl-2.5 pr-2 rounded-l-full bg-client-primary hover:bg-client-primary-hover text-white shadow-[0_8px_20px_rgba(22,34,41,0.16)] border border-r-0 border-white/25 flex items-center gap-1 transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <Compass className="w-4 h-4" />
        </button>
      ) : (
        <div className="relative ml-auto w-fit">
          {!open && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Thu nhỏ nút Trợ lý AI"
              title="Thu nhỏ sang cạnh phải"
              className="absolute -top-2.5 -left-2.5 z-10 w-7 h-7 rounded-full bg-white text-client-primary border border-client-border shadow-sm hover:bg-client-soft flex items-center justify-center transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMinimized(false);
              setOpen((v) => !v);
            }}
            aria-label={open ? "Thu gọn Trợ lý AI" : "Mở Trợ lý AI VN.TRAVEL"}
            title={open ? "Thu gọn Trợ lý AI" : "Trợ lý AI VN.TRAVEL"}
            className="relative h-11 w-11 sm:h-14 sm:w-14 rounded-full bg-client-primary hover:bg-client-primary-hover text-white shadow-[0_12px_28px_rgba(22,34,41,0.18)] ring-2 ring-white/25 flex items-center justify-center transition-colors"
          >
            {open ? (
              <X className="w-5 h-5 sm:w-6 sm:h-6" />
            ) : (
              <>
                <Compass className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                <span className="absolute top-0.5 right-0.5 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-status-success ring-2 ring-client-primary" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
