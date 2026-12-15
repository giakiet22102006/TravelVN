"use client";

import { useCallback, useState } from "react";

export type AdminDeleteConfirmState =
  | { kind: "one"; id: string; name: string }
  | { kind: "bulk"; count: number }
  | null;

interface UseAdminBulkActionOptions {
  selectedIds: string[];
  bulkEndpoint: string;
  confirmBulkAction?: string;
  deleteOneEndpoint: (id: string) => string;
  defaultBulkError?: string;
  defaultDeleteError?: string;
  defaultDeleteSuccess?: string;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  onAfterMutation: () => void;
}

export function useAdminBulkAction({
  selectedIds,
  bulkEndpoint,
  confirmBulkAction = "DELETE",
  deleteOneEndpoint,
  defaultBulkError = "Không thể thực hiện thao tác hàng loạt",
  defaultDeleteError = "Không thể xóa mục đã chọn",
  defaultDeleteSuccess,
  onSuccess,
  onError,
  onAfterMutation,
}: UseAdminBulkActionOptions) {
  const [bulkAction, setBulkAction] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [confirmState, setConfirmState] =
    useState<AdminDeleteConfirmState>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const requestDeleteOne = useCallback((id: string, name: string) => {
    setConfirmState({ kind: "one", id, name });
  }, []);

  const executeBulk = useCallback(
    async (action: string) => {
      onError("");
      setBulkLoading(true);
      try {
        const res = await fetch(bulkEndpoint, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ids: selectedIds }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          onError(data.message || defaultBulkError);
          return;
        }
        onSuccess(data.message);
        setBulkAction("");
        onAfterMutation();
      } finally {
        setBulkLoading(false);
      }
    },
    [
      bulkEndpoint,
      selectedIds,
      defaultBulkError,
      onError,
      onSuccess,
      onAfterMutation,
    ]
  );

  const handleBulkApply = useCallback(async () => {
    if (!bulkAction || selectedIds.length === 0 || bulkLoading) return;
    if (bulkAction === confirmBulkAction) {
      setConfirmState({ kind: "bulk", count: selectedIds.length });
      return;
    }
    try {
      await executeBulk(bulkAction);
    } catch {
      onError("Không thể kết nối máy chủ");
    }
  }, [bulkAction, selectedIds.length, bulkLoading, confirmBulkAction, executeBulk, onError]);

  const executeConfirm = useCallback(async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    onError("");
    try {
      if (confirmState.kind === "one") {
        const res = await fetch(deleteOneEndpoint(confirmState.id), {
          method: "DELETE",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          onError(data.message || defaultDeleteError);
          return;
        }
        onSuccess(data.message || defaultDeleteSuccess || "");
        onAfterMutation();
      } else {
        await executeBulk(confirmBulkAction);
      }
    } catch {
      onError("Không thể kết nối máy chủ");
    } finally {
      setConfirmLoading(false);
      setConfirmState(null);
    }
  }, [
    confirmState,
    deleteOneEndpoint,
    defaultDeleteError,
    defaultDeleteSuccess,
    confirmBulkAction,
    executeBulk,
    onError,
    onSuccess,
    onAfterMutation,
  ]);

  return {
    bulkAction,
    setBulkAction,
    bulkLoading,
    confirmState,
    setConfirmState,
    confirmLoading,
    requestDeleteOne,
    handleBulkApply,
    executeConfirm,
  };
}
