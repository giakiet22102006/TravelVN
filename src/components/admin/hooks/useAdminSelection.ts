"use client";

import { useCallback, useState } from "react";

export function useAdminSelection<T extends { id: string }>(items: T[]) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const isAllSelected = items.length > 0 && selectedIds.length === items.length;

  const toggleAll = useCallback(
    (checked: boolean) => {
      setSelectedIds(checked ? items.map((it) => it.id) : []);
    },
    [items]
  );

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  return {
    selectedIds,
    setSelectedIds,
    isAllSelected,
    toggleAll,
    toggleOne,
    clearSelection,
  };
}
