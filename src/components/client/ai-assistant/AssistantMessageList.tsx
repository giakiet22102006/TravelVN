"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { ChatMarkdown } from "@/components/client/ChatMarkdown";
import type { AssistantTourContext } from "@/lib/ai";
import { AssistantTourCard } from "./AssistantTourCard";
import type { ChatMessage } from "./types";

interface AssistantMessageListProps {
  messages: ChatMessage[];
  addedIds: Record<string, boolean>;
  loading: boolean;
  hasStreamedDraft: boolean;
  statusLabel: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onQuickAdd: (tour: AssistantTourContext) => void;
}

export function AssistantMessageList({
  messages,
  addedIds,
  loading,
  hasStreamedDraft,
  statusLabel,
  scrollRef,
  onClose,
  onQuickAdd,
}: AssistantMessageListProps) {
  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-surface-page"
    >
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex flex-col ${
            msg.role === "user" ? "items-end" : "items-start"
          }`}
        >
          <div
            className={`max-w-[88%] rounded-[12px] px-3.5 py-2.5 text-[13px] leading-relaxed ${
              msg.role === "user"
                ? "bg-client-primary text-white rounded-br-[4px]"
                : "bg-white text-ink border border-border-subtle rounded-bl-[4px] shadow-sm"
            }`}
          >
            <ChatMarkdown content={msg.content} isUser={msg.role === "user"} />
          </div>

          {msg.role === "assistant" && msg.tours && msg.tours.length > 0 && (
            <div className="mt-2 w-full space-y-2">
              {msg.tours.map((t) => (
                <AssistantTourCard
                  key={t.id}
                  tour={t}
                  isAdded={Boolean(addedIds[t.id])}
                  onClose={onClose}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          )}
        </div>
      ))}

      {loading && !hasStreamedDraft && (
        <div className="inline-flex items-center gap-2 bg-white border border-border-subtle rounded-[12px] px-3.5 py-2 text-[12px] text-ink-muted">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-client-primary" />
          <span>{statusLabel}</span>
        </div>
      )}
    </div>
  );
}
