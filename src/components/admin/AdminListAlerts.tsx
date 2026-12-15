"use client";

interface AdminListAlertsProps {
  notice?: string;
  error?: string;
  onClearNotice?: () => void;
  onClearError?: () => void;
}

export function AdminListAlerts({
  notice,
  error,
  onClearNotice,
  onClearError,
}: AdminListAlertsProps) {
  return (
    <>
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>{notice}</span>
          {onClearNotice && (
            <button
              type="button"
              onClick={onClearNotice}
              className="text-xs underline"
            >
              Đóng
            </button>
          )}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-semibold flex items-center justify-between">
          <span>{error}</span>
          {onClearError && (
            <button
              type="button"
              onClick={onClearError}
              className="text-xs underline"
            >
              Đóng
            </button>
          )}
        </div>
      )}
    </>
  );
}
