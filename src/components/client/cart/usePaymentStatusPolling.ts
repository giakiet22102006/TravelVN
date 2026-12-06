"use client";

import { useCallback, useEffect, useState } from "react";
import type { CreatedOrderResponse } from "./types";

interface UsePaymentStatusPollingParams {
  createdOrder: CreatedOrderResponse | null;
  setCreatedOrder: React.Dispatch<
    React.SetStateAction<CreatedOrderResponse | null>
  >;
  currentUserId: string | undefined;
  refreshUser: () => Promise<void>;
  refreshedPaidOrderRef: React.MutableRefObject<string | null>;
}

interface OrderStatusPollPayload {
  sandboxEnabled?: unknown;
  order?: {
    status: CreatedOrderResponse["status"];
    paymentStatus: CreatedOrderResponse["paymentStatus"];
    refundStatus: CreatedOrderResponse["refundStatus"];
    expiresAt?: string | null;
    paidAt?: string | null;
    pointsEarned?: unknown;
  };
}

export function usePaymentStatusPolling({
  createdOrder,
  setCreatedOrder,
  currentUserId,
  refreshUser,
  refreshedPaidOrderRef,
}: UsePaymentStatusPollingParams) {
  const [sandboxEnabled, setSandboxEnabled] = useState(false);
  const [simulatingSandbox, setSimulatingSandbox] = useState(false);
  const [sandboxNotice, setSandboxNotice] = useState<string | null>(null);
  const [countdownMs, setCountdownMs] = useState<number>(0);

  const pollOrderStatus = useCallback(
    async (order: CreatedOrderResponse): Promise<boolean> => {
      try {
        const qs = `?phone=${encodeURIComponent(order.phone)}`;
        const res = await fetch(
          `/api/client/orders/${encodeURIComponent(order.code)}/status${qs}`,
          { cache: "no-store" }
        );
        if (!res.ok) return false;
        const data = (await res.json()) as OrderStatusPollPayload;
        if (typeof data.sandboxEnabled === "boolean") {
          setSandboxEnabled(data.sandboxEnabled);
        }
        if (data.order) {
          const nextOrder = data.order;
          setCreatedOrder((prev) =>
            prev
              ? {
                  ...prev,
                  status: nextOrder.status,
                  paymentStatus: nextOrder.paymentStatus,
                  refundStatus: nextOrder.refundStatus,
                  expiresAt: nextOrder.expiresAt,
                  paidAt: nextOrder.paidAt,
                  pointsEarned:
                    typeof nextOrder.pointsEarned === "number"
                      ? nextOrder.pointsEarned
                      : prev.pointsEarned,
                }
              : prev
          );
        }
        return true;
      } catch {
        return false;
      }
    },
    [setCreatedOrder]
  );

  // Poll status every 3s while awaiting online payment (skip polling interval for CASH)
  useEffect(() => {
    if (!createdOrder) return;
    if (createdOrder.paymentMethod === "CASH") return;

    void pollOrderStatus(createdOrder);

    if (
      createdOrder.status !== "INITIAL" ||
      createdOrder.paymentStatus === "PAID"
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      void pollOrderStatus(createdOrder);
    }, 3000);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    createdOrder?.code,
    createdOrder?.paymentMethod,
    createdOrder?.status,
    createdOrder?.paymentStatus,
    pollOrderStatus,
  ]);

  // Refresh user points once when a logged-in order becomes PAID & not CANCELLED
  useEffect(() => {
    if (!createdOrder || !currentUserId) return;
    if (
      createdOrder.paymentStatus === "PAID" &&
      createdOrder.status !== "CANCELLED" &&
      refreshedPaidOrderRef.current !== createdOrder.id
    ) {
      refreshedPaidOrderRef.current = createdOrder.id;
      void refreshUser();
    }
  }, [createdOrder, currentUserId, refreshUser, refreshedPaidOrderRef]);

  // Live 15:00 countdown timer
  useEffect(() => {
    if (
      !createdOrder?.expiresAt ||
      createdOrder.status !== "INITIAL" ||
      createdOrder.paymentStatus === "PAID"
    ) {
      setCountdownMs(0);
      return;
    }

    const expiresAt = createdOrder.expiresAt;
    const updateRemaining = () => {
      const target = new Date(expiresAt).getTime();
      const diff = Math.max(0, target - Date.now());
      setCountdownMs(diff);
    };

    updateRemaining();
    const interval = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(interval);
  }, [
    createdOrder?.expiresAt,
    createdOrder?.status,
    createdOrder?.paymentStatus,
  ]);

  const handleSimulateSandboxPayment = useCallback(async () => {
    if (!createdOrder) return;
    setSimulatingSandbox(true);
    setSandboxNotice(null);
    try {
      const res = await fetch(
        `/api/client/orders/${encodeURIComponent(createdOrder.code)}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: createdOrder.phone }),
        }
      );
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setSandboxNotice(data.message || "Không thể mô phỏng thanh toán");
        return;
      }
      await pollOrderStatus(createdOrder);
    } catch {
      setSandboxNotice("Lỗi kết nối khi gọi Sandbox Webhook");
    } finally {
      setSimulatingSandbox(false);
    }
  }, [createdOrder, pollOrderStatus]);

  return {
    sandboxEnabled,
    simulatingSandbox,
    sandboxNotice,
    countdownMs,
    handleSimulateSandboxPayment,
  };
}
