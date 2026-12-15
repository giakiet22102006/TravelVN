"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/components/client/CartContext";
import type { AssistantTourContext } from "@/lib/ai";
import {
  buildPageContext,
  buildQuickAddPayload,
  isCartOrCheckoutRoute,
  readSseResponse,
  resolveFabPositionClass,
} from "./assistantHelpers";
import {
  INITIAL_MESSAGE,
  STORAGE_MESSAGES_KEY,
  STORAGE_OPEN_KEY,
  type ChatMessage,
} from "./types";

export function useAiAssistantChat() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { addItem } = useCart();

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState("Đang tìm tour phù hợp...");
  const [hasStreamedDraft, setHasStreamedDraft] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [hydrated, setHydrated] = useState(false);
  const [footerInView, setFooterInView] = useState(false);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isCartPage = isCartOrCheckoutRoute(pathname);
  const activeTourSlug = useMemo(() => {
    const match = pathname.match(/^\/tours\/([^/?#]+)$/);
    return match ? decodeURIComponent(match[1]) : undefined;
  }, [pathname]);
  const isTourDetailPage = Boolean(activeTourSlug);
  const shiftFabUp = footerInView || isCartPage || isTourDetailPage;

  // Auto-tuck the floating button to the right edge on checkout/tour-detail pages
  // so it never overlaps sticky booking bars or payment CTAs at 1280px viewports.
  useEffect(() => {
    if (isCartPage || isTourDetailPage) {
      setMinimized(true);
    }
  }, [isCartPage, isTourDetailPage]);

  // Observe #footer-newsletter so FAB shifts upward & never overlaps "Đăng Ký Ngay"
  useEffect(() => {
    const footerEl = document.getElementById("footer-newsletter");
    if (!footerEl || typeof IntersectionObserver === "undefined") {
      setFooterInView(false);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setFooterInView(Boolean(entry?.isIntersecting));
      },
      { threshold: 0.05 }
    );

    observer.observe(footerEl);
    return () => observer.disconnect();
  }, [pathname]);

  // Restore persisted chat history & open state across route transitions
  useEffect(() => {
    try {
      const savedMessages = window.sessionStorage.getItem(STORAGE_MESSAGES_KEY);
      if (savedMessages) {
        const parsed = JSON.parse(savedMessages);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed.slice(-20));
        }
      }
      const savedOpen = window.sessionStorage.getItem(STORAGE_OPEN_KEY);
      if (savedOpen === "1") {
        setOpen(true);
      }
    } catch {
      // Ignore sessionStorage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || loading) return;
    try {
      window.sessionStorage.setItem(
        STORAGE_MESSAGES_KEY,
        JSON.stringify(messages.slice(-20))
      );
    } catch {
      // Ignore quota errors
    }
  }, [messages, hydrated, loading]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(STORAGE_OPEN_KEY, open ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  }, [open, hydrated]);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function resetConversation() {
    setMessages([INITIAL_MESSAGE]);
    try {
      window.sessionStorage.removeItem(STORAGE_MESSAGES_KEY);
    } catch {
      // Ignore
    }
  }

  function handleQuickAddToCart(t: AssistantTourContext) {
    const ok = addItem(buildQuickAddPayload(t));
    if (ok) {
      setAddedIds((prev) => ({ ...prev, [t.id]: true }));
      setOpen(false);
      router.push("/checkout");
    }
  }

  function upsertBotMessage(
    botId: string,
    updater: (prev: ChatMessage | undefined) => ChatMessage
  ) {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === botId);
      if (idx === -1) return [...prev, updater(undefined)];
      const next = [...prev];
      next[idx] = updater(prev[idx]);
      return next;
    });
  }

  async function consumeSseResponse(
    res: Response,
    botId: string
  ): Promise<boolean> {
    return readSseResponse(res, (eventName, payload) => {
      if (eventName === "status" && typeof payload.label === "string") {
        setStatusLabel(payload.label);
      } else if (eventName === "delta" && typeof payload.text === "string") {
        const chunk = payload.text;
        setHasStreamedDraft(true);
        upsertBotMessage(botId, (existing) => ({
          id: botId,
          role: "assistant",
          content: `${existing?.content ?? ""}${chunk}`,
          tours: existing?.tours,
          source: "gemini",
        }));
      } else if (eventName === "done") {
        setHasStreamedDraft(true);
        upsertBotMessage(botId, () => ({
          id: botId,
          role: "assistant",
          content:
            typeof payload.reply === "string"
              ? payload.reply
              : "Xin lỗi, mình chưa thể trả lời lúc này.",
          tours: Array.isArray(payload.recommendedTours)
            ? (payload.recommendedTours as AssistantTourContext[])
            : undefined,
          source: payload.source as ChatMessage["source"],
        }));
      } else if (eventName === "error") {
        upsertBotMessage(botId, () => ({
          id: botId,
          role: "assistant",
          content:
            typeof payload.message === "string"
              ? payload.message
              : "Trợ lý AI đang bận, vui lòng thử lại sau ít giây.",
        }));
      }
    });
  }

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setHasStreamedDraft(false);
    setStatusLabel("Đang tìm tour phù hợp...");

    const botId = `bot-${Date.now()}`;

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== "welcome")
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch("/api/client/ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          pageContext: buildPageContext(pathname, activeTourSlug),
          stream: true,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("text/event-stream")) {
        const finished = await consumeSseResponse(res, botId);
        if (!finished) {
          upsertBotMessage(botId, (existing) => ({
            id: botId,
            role: "assistant",
            content:
              existing?.content ||
              "Kết nối phản hồi bị ngắt giữa chừng, bạn thử gửi lại giúp mình nhé!",
            tours: existing?.tours,
            source: existing?.source,
          }));
        }
        return;
      }

      const data = await res.json();
      const assistantMsg: ChatMessage = {
        id: botId,
        role: "assistant",
        content: res.ok
          ? data.reply
          : data.message || "Xin lỗi, mình chưa thể trả lời lúc này.",
        tours: Array.isArray(data.recommendedTours)
          ? data.recommendedTours
          : undefined,
        source: data.source,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: "Kết nối mạng đang gián đoạn, bạn thử gửi lại giúp mình nhé!",
        },
      ]);
    } finally {
      setLoading(false);
      setHasStreamedDraft(false);
    }
  }

  return {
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
    positionClass: resolveFabPositionClass(minimized, open, shiftFabUp),
    resetConversation,
    handleQuickAddToCart,
    sendQuestion,
  };
}
