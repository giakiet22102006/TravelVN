"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Filter,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { formatCurrencyVND, formatDateTimeVN } from "@/lib/format";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";

interface WebhookLogRow {
  id: string;
  provider: string;
  eventId: string;
  orderCode: string;
  amount: number;
  signatureValid: boolean;
  outcome: string;
  payload: unknown;
  createdAt: string;
}

function getOutcomeBadgeClass(outcome: string): string {
  const upper = outcome.toUpperCase();
  if (upper.includes("PAID") || upper.includes("SUCCESS") || upper.includes("APPROVED")) {
    return "bg-[#CCFBF1] text-[#0F766E]";
  }
  if (upper.includes("REFUND") || upper.includes("INVALID") || upper.includes("REJECT")) {
    return "bg-[#FEE2E2] text-[#B91C1C]";
  }
  return "bg-[#FEF3C7] text-[#B45309]";
}

export default function AdminWebhooksPage() {
  const { hasPermission } = useAdminPermissions();
  const canAccess = hasPermission(["order_view", "setting_view"]);

  const [items, setItems] = useState<WebhookLogRow[]>([]);
  const [outcomeOptions, setOutcomeOptions] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  const [outcome, setOutcome] = useState("");
  const [signatureValid, setSignatureValid] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [selectedLog, setSelectedLog] = useState<WebhookLogRow | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (outcome) params.set("outcome", outcome);
      if (signatureValid) params.set("signatureValid", signatureValid);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/settings/webhooks?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải nhật ký webhook");
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(Number(data.total || 0));
      if (Array.isArray(data.outcomeOptions)) {
        setOutcomeOptions(data.outcomeOptions);
      }
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, outcome, signatureValid, debouncedSearch]);

  useEffect(() => {
    if (!canAccess) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchLogs();
  }, [canAccess, fetchLogs]);

  function resetFilters() {
    setOutcome("");
    setSignatureValid("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  async function copyPayload() {
    if (!selectedLog) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(selectedLog.payload, null, 2)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Trình duyệt không cho phép sao chép clipboard");
    }
  }

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Nhật ký Webhook thanh toán" />
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224] flex items-center gap-2.5">
          <Activity className="w-7 h-7 text-[#4880FF]" />
          <span>Nhật ký Webhook thanh toán</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#606060] mt-1">
          Đối soát toàn bộ sự kiện thanh toán VietQR / SePay, trạng thái chữ ký
          HMAC và payload gốc.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-semibold">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo kết quả xử lý"
          value={outcome}
          onChange={(e) => {
            setOutcome(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả kết quả (Outcome)</option>
          {outcomeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo chữ ký HMAC"
          value={signatureValid}
          onChange={(e) => {
            setSignatureValid(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả chữ ký</option>
          <option value="true">Chữ ký hợp lệ</option>
          <option value="false">Chữ ký không hợp lệ</option>
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn, eventId..."
            className="h-10 w-64 pl-9 pr-3 rounded-lg border border-[#D5D5D5] text-sm focus:outline-none focus:border-[#4880FF]"
          />
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="h-10 px-3 rounded-lg text-sm font-bold text-[#B91C1C] hover:bg-red-50 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Xóa bộ lọc
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              <th className="py-3.5 px-3 whitespace-nowrap">Thời gian</th>
              <th className="py-3.5 px-2.5 whitespace-nowrap">Provider</th>
              <th className="py-3.5 px-2.5">Event ID</th>
              <th className="py-3.5 px-2.5 whitespace-nowrap">Mã đơn</th>
              <th className="py-3.5 px-2.5 text-right whitespace-nowrap">Số tiền</th>
              <th className="py-3.5 px-2.5 text-center whitespace-nowrap">Chữ ký</th>
              <th className="py-3.5 px-2.5 text-center whitespace-nowrap">Kết quả</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">Payload</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[#667479]">
                  Đang tải nhật ký webhook...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-[#667479]">
                  Chưa có bản ghi webhook nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((log) => (
                <tr key={log.id} className="hover:bg-[#F5F6FA]/60">
                  <td className="py-3.5 px-4 text-xs font-semibold text-[#606060] whitespace-nowrap tabular-nums">
                    {formatDateTimeVN(log.createdAt)}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-bold text-[#202224]">
                    {log.provider}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-mono text-[#606060] max-w-[180px] truncate">
                    {log.eventId}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-bold text-[#4880FF]">
                    {log.orderCode || "—"}
                  </td>
                  <td className="py-3.5 px-3 text-right text-xs font-bold text-[#202224] tabular-nums whitespace-nowrap">
                    {formatCurrencyVND(log.amount)}
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    {log.signatureValid ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CCFBF1] text-[#0F766E] text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        Hợp lệ
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold">
                        <ShieldAlert className="w-3 h-3" />
                        Sai chữ ký
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${getOutcomeBadgeClass(log.outcome)}`}
                    >
                      {log.outcome}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLog(log);
                        setCopied(false);
                      }}
                      className="h-8 px-3 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] hover:text-[#4880FF] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      JSON
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#606060] font-semibold">
        <div>
          Hiển thị {startRecord} - {endRecord} của {total}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Trước
          </button>
          <span className="px-2">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            Sau
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Raw JSON Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white border border-[#E0E0E0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E0E0E0] flex items-center justify-between gap-3 bg-[#FCFDFD]">
              <div>
                <h2 className="text-base font-bold text-[#202224]">
                  Webhook Payload — {selectedLog.orderCode || selectedLog.eventId}
                </h2>
                <p className="text-xs text-[#606060] mt-0.5">
                  {selectedLog.provider} • {formatDateTimeVN(selectedLog.createdAt)} •{" "}
                  {selectedLog.outcome}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyPayload()}
                  className="h-8 px-3 rounded-lg border border-[#D5D5D5] bg-white hover:border-[#4880FF] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? "Đã chép" : "Sao chép"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  aria-label="Đóng"
                  className="w-8 h-8 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center text-[#606060]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-auto bg-[#162229] text-[#E2E8F0]">
              <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap break-all">
                {JSON.stringify(selectedLog.payload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
