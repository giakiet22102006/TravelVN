"use client";

import { useCallback, useState } from "react";
import type { ClientUserProfile } from "@/components/client/ClientLayoutShell";
import { WELCOME_BONUS_POINTS } from "@/lib/loyalty";
import type { ClaimSuccessState, CreatedOrderResponse } from "./types";

interface UseOrderClaimParams {
  createdOrder: CreatedOrderResponse | null;
  setCurrentUser: (user: ClientUserProfile | null) => void;
  refreshedPaidOrderRef: React.MutableRefObject<string | null>;
}

export function useOrderClaim({
  createdOrder,
  setCurrentUser,
  refreshedPaidOrderRef,
}: UseOrderClaimParams) {
  const [claimToken, setClaimToken] = useState<string | null>(null);
  const [quickRegPassword, setQuickRegPassword] = useState("");
  const [quickRegLoading, setQuickRegLoading] = useState(false);
  const [quickRegError, setQuickRegError] = useState<string | null>(null);
  const [quickRegConflict, setQuickRegConflict] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState<ClaimSuccessState | null>(
    null
  );

  const initClaimForOrder = useCallback((token: string | null) => {
    setClaimToken(token);
    setClaimSuccess(null);
    setQuickRegPassword("");
    setQuickRegError(null);
    setQuickRegConflict(false);
  }, []);

  const handleQuickRegisterClaim = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!claimToken || !createdOrder) return;
      setQuickRegError(null);
      setQuickRegConflict(false);

      if (quickRegPassword.length < 6) {
        setQuickRegError("Mật khẩu phải có ít nhất 6 ký tự.");
        return;
      }

      setQuickRegLoading(true);
      try {
        const res = await fetch("/api/client/orders/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "quick-register",
            claimToken,
            password: quickRegPassword,
          }),
        });
        const data = (await res.json()) as {
          message?: string;
          user?: ClientUserProfile;
          pointsAwarded?: unknown;
        };
        if (res.status === 409) {
          setQuickRegConflict(true);
          setQuickRegError(
            data.message ||
              "Email này đã được đăng ký tài khoản VN.TRAVEL. Vui lòng đăng nhập để lưu đơn."
          );
          return;
        }
        if (!res.ok) {
          setQuickRegError(
            data.message || "Không thể tạo mật khẩu lưu đơn, vui lòng thử lại."
          );
          return;
        }

        if (data.user) {
          setCurrentUser(data.user);
        }
        const orderPointsAwarded =
          typeof data.pointsAwarded === "number" && data.pointsAwarded > 0
            ? data.pointsAwarded
            : 0;
        if (createdOrder.paymentStatus === "PAID" || orderPointsAwarded > 0) {
          refreshedPaidOrderRef.current = createdOrder.id;
        }
        setClaimSuccess({
          totalPointsAdded: WELCOME_BONUS_POINTS + orderPointsAwarded,
          orderPointsAwarded,
        });
        setClaimToken(null);
        setQuickRegPassword("");
      } catch {
        setQuickRegError("Không thể kết nối máy chủ, vui lòng thử lại.");
      } finally {
        setQuickRegLoading(false);
      }
    },
    [
      claimToken,
      createdOrder,
      quickRegPassword,
      refreshedPaidOrderRef,
      setCurrentUser,
    ]
  );

  const handleQuickRegPasswordChange = useCallback((value: string) => {
    setQuickRegPassword(value);
    setQuickRegError(null);
  }, []);

  return {
    claimToken,
    claimSuccess,
    quickRegPassword,
    handleQuickRegPasswordChange,
    quickRegLoading,
    quickRegError,
    quickRegConflict,
    initClaimForOrder,
    handleQuickRegisterClaim,
  };
}
