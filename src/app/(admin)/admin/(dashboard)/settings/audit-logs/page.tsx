"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Filter,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";

interface AuditLogRow {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  meta: unknown;
  ip: string | null;
  requestId: string | null;
  createdAt: string;
}

const AUDIT_PERMISSIONS = [
  "role_view",
  "admin_view",
  "role-view",
  "account-admin-view",
];

function getActionBadgeClass(action: string): string {
  const upper = action.toUpperCase();
  if (
    upper.includes("DELETE") ||
    upper.includes("LOCK") ||
    upper.includes("REJECT")
  ) {
    return "bg-[#FEE2E2] text-[#B91C1C]";
  }
  if (
    upper.includes("CREATE") ||
    upper.includes("RESTORE") ||
    upper.includes("APPROVE")
  ) {
    return "bg-[#CCFBF1] text-[#0F766E]";
  }
  return "bg-[#E0EAFF] text-[#1D4ED8]";
}

export default function AdminAuditLogsPage() {
  const { hasPermission } = useAdminPermissions();
  const canAccess = hasPermission(AUDIT_PERMISSIONS);

  const [items, setItems] = useState<AuditLogRow[]>([]);
  const [actionOptions, setActionOptions] = useState<string[]>([]);
  const [targetTypeOptions, setTargetTypeOptions] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  const [actionFilter, setActionFilter] = useState("");
  const [targetTypeFilter, setTargetTypeFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (actionFilter) params.set("action", actionFilter);
      if (targetTypeFilter) params.set("targetType", targetTypeFilter);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(
        `/api/admin/settings/audit-logs?${params.toString()}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải nhật ký kiểm toán");
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(Number(data.total || 0));
      if (Array.isArray(data.actionOptions)) {
        setActionOptions(data.actionOptions);
      }
      if (Array.isArray(data.targetTypeOptions)) {
        setTargetTypeOptions(data.targetTypeOptions);
      }
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, targetTypeFilter, debouncedSearch]);

  useEffect(() => {
    if (!canAccess) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchLogs();
  }, [canAccess, fetchLogs]);

  function resetFilters() {
    setActionFilter("");
    setTargetTypeFilter("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  async function copyMeta() {
    if (!selectedLog) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(selectedLog.meta, null, 2)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Trình duyệt không cho phép sao chép clipboard");
    }
  }

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Nhật ký kiểm toán hệ thống" />
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224] flex items-center gap-2.5">
          <ShieldCheck className="w-7 h-7 text-[#4880FF]" />
          <span>Nhật ký kiểm toán (Audit Logs)</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#606060] mt-1">
          Theo dõi toàn bộ thay đổi nhạy cảm của quản trị viên trên đơn hàng,
          phân quyền, tài khoản, mã giảm giá và cấu hình hệ thống.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm font-semibold">
          {error}
        </div>
      )}

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#202224] pr-2">
          <Filter className="w-4 h-4" />
          <span>Bộ lọc</span>
        </div>

        <select
          aria-label="Lọc theo hành động"
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả hành động</option>
          {actionOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo đối tượng"
          value={targetTypeFilter}
          onChange={(e) => {
            setTargetTypeFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả đối tượng</option>
          {targetTypeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm email, targetId, IP, requestId..."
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

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[820px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              <th className="py-3.5 px-3 whitespace-nowrap">Thời gian</th>
              <th className="py-3.5 px-3 whitespace-nowrap">Người thực hiện</th>
              <th className="py-3.5 px-3 whitespace-nowrap">Hành động</th>
              <th className="py-3.5 px-3 whitespace-nowrap">Đối tượng</th>
              <th className="py-3.5 px-3 whitespace-nowrap">IP / Request ID</th>
              <th className="py-3.5 px-3 text-right whitespace-nowrap">
                Chi tiết
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#667479]">
                  Đang tải nhật ký kiểm toán...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#667479]">
                  Chưa có bản ghi kiểm toán nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((log) => (
                <tr key={log.id} className="hover:bg-[#F5F6FA]/60">
                  <td className="py-3.5 px-3 text-xs font-semibold text-[#606060] whitespace-nowrap tabular-nums">
                    {formatDateTimeVN(log.createdAt)}
                  </td>
                  <td className="py-3.5 px-3 text-xs">
                    <div className="font-bold text-[#202224]">
                      {log.actorEmail || "Hệ thống"}
                    </div>
                    {log.actorRole && (
                      <div className="text-[11px] text-[#606060]">
                        {log.actorRole}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${getActionBadgeClass(log.action)}`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-xs">
                    <div className="font-bold text-[#202224]">
                      {log.targetType}
                    </div>
                    {log.targetId && (
                      <div className="text-[11px] font-mono text-[#4880FF] max-w-[180px] truncate">
                        {log.targetId}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-xs font-mono text-[#606060]">
                    <div>{log.ip || "—"}</div>
                    {log.requestId && (
                      <div className="text-[11px] max-w-[160px] truncate text-[#888]">
                        {log.requestId}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLog(log);
                        setCopied(false);
                      }}
                      className="h-8 px-3 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] hover:text-[#4880FF] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      Meta
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
                  Audit Metadata — {selectedLog.action}
                </h2>
                <p className="text-xs text-[#606060] mt-0.5">
                  {selectedLog.actorEmail || "Hệ thống"} •{" "}
                  {selectedLog.targetType}
                  {selectedLog.targetId ? ` (${selectedLog.targetId})` : ""} •{" "}
                  {formatDateTimeVN(selectedLog.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyMeta()}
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
                {JSON.stringify(selectedLog.meta, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
