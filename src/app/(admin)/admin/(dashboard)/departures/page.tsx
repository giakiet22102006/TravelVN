"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Loader2,
  Plane,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { formatCurrencyVND, formatDateVN } from "@/lib/format";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";

interface DepartureHubRow {
  id: string;
  tourId: string;
  code: string;
  departureDate: string;
  returnDate: string | null;
  departureLocation: string;
  airline: string | null;
  flightOut: string | null;
  flightBack: string | null;
  hotelStar: number;
  priceNewAdult: number;
  priceAdult: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  status: "ACTIVE" | "INACTIVE";
  soldSeats: number;
  heldSeats: number;
  remainingSeats: number;
  totalCapacity: number;
  fillRate: number;
  totalSingleRooms: number;
  orderCount: number;
  tour: {
    id: string;
    code: string;
    name: string;
    slug: string;
    durationDays: number;
  };
}

interface ManifestPassengerRow {
  stt: number;
  orderCode: string;
  paymentStatusLabel: string;
  passengerName: string;
  tierLabel: string;
  genderLabel: string;
  birthDate: string;
  documentNumber: string;
  singleRoomCount: number;
  contactName: string;
  contactPhone: string;
  note: string;
}

interface ManifestPayload {
  departure: {
    id: string;
    code: string;
    departureDate: string;
    returnDate: string | null;
    departureLocation: string;
    airline: string | null;
    flightOut: string | null;
    flightBack: string | null;
    tourName: string;
    tourCode: string;
  };
  totalPassengers: number;
  rows: ManifestPassengerRow[];
}

function getFillBarColor(fillRate: number): string {
  if (fillRate >= 85) return "bg-[#EA0234]";
  if (fillRate >= 50) return "bg-[#F59E0B]";
  return "bg-[#0F766E]";
}

export default function AdminDeparturesPage() {
  const { hasPermission } = useAdminPermissions();
  const canAccess = hasPermission(["tour_view", "order_view"]);
  const canViewManifest = hasPermission("order_view");

  const [items, setItems] = useState<DepartureHubRow[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [departureLocation, setDepartureLocation] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");

  const [manifestOpen, setManifestOpen] = useState(false);
  const [manifestLoading, setManifestLoading] = useState(false);
  const [manifestError, setManifestError] = useState("");
  const [manifestData, setManifestData] = useState<ManifestPayload | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchDepartures = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      if (departureLocation) params.set("departureLocation", departureLocation);
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await fetch(`/api/admin/departures?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(data.message || "Không thể tải danh sách lịch khởi hành");
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(Number(data.total || 0));
      if (Array.isArray(data.locations)) {
        setLocations(data.locations);
      }
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }, [page, fromDate, toDate, departureLocation, debouncedSearch]);

  useEffect(() => {
    if (!canAccess) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    void fetchDepartures();
  }, [canAccess, fetchDepartures]);

  async function openManifestModal(depId: string) {
    setManifestOpen(true);
    setManifestLoading(true);
    setManifestError("");
    setManifestData(null);
    try {
      const res = await fetch(
        `/api/admin/departures/${encodeURIComponent(depId)}/manifest?format=json`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setManifestError(data.message || "Không thể tải danh sách hành khách");
        return;
      }
      setManifestData(data as ManifestPayload);
    } catch {
      setManifestError("Không thể kết nối máy chủ");
    } finally {
      setManifestLoading(false);
    }
  }

  function resetFilters() {
    setFromDate("");
    setToDate("");
    setDepartureLocation("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  if (forbidden) {
    return (
      <AdminForbiddenCard title="Bạn không có quyền xem Điều hành khởi hành" />
    );
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, page * limit);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224] flex items-center gap-2.5">
            <CalendarClock className="w-7 h-7 text-[#4880FF]" />
            <span>Điều hành khởi hành</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#606060] mt-1">
            Theo dõi tỷ lệ lấp đầy đoàn, số phòng đơn, thông tin chuyến bay và
            xuất Danh sách hành khách (Passenger Manifest CSV).
          </p>
        </div>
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

        <div className="flex items-center gap-2">
          <input
            aria-label="Khởi hành từ ngày"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
          <span className="text-sm text-[#667479]">-</span>
          <input
            aria-label="Khởi hành đến ngày"
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 rounded-lg border border-[#D5D5D5] text-sm"
          />
        </div>

        <select
          aria-label="Lọc theo điểm khởi hành"
          value={departureLocation}
          onChange={(e) => {
            setDepartureLocation(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg border border-[#D5D5D5] bg-white text-sm font-semibold"
        >
          <option value="">Tất cả điểm khởi hành</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-[#667479] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đoàn, tên tour, hãng bay..."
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
        <table className="w-full min-w-[980px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              <th className="py-4 px-4">Mã đoàn &amp; Tour</th>
              <th className="py-4 px-3">Ngày đi / Về</th>
              <th className="py-4 px-3">Điểm đi &amp; Chuyến bay</th>
              <th className="py-4 px-3">Chỗ (Bán / Giữ / Trống)</th>
              <th className="py-4 px-3">Tỷ lệ lấp đầy</th>
              <th className="py-4 px-3 text-center">P.Đơn</th>
              <th className="py-4 px-4 text-right">Manifest</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#667479]">
                  Đang tải lịch khởi hành...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#667479]">
                  Không tìm thấy lịch khởi hành nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((dep) => (
                <tr key={dep.id} className="hover:bg-[#F5F6FA]/60 align-top">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#4880FF] tabular-nums">
                        {dep.code}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          dep.status === "ACTIVE"
                            ? "bg-[#CCFBF1] text-[#0F766E]"
                            : "bg-[#FEE2E2] text-[#B91C1C]"
                        }`}
                      >
                        {dep.status === "ACTIVE" ? "Mở bán" : "Tạm dừng"}
                      </span>
                    </div>
                    <Link
                      href={`/admin/tours/edit/${dep.tour.id}`}
                      className="text-xs font-semibold text-[#202224] hover:text-[#4880FF] line-clamp-2 mt-1 max-w-[260px] block"
                    >
                      {dep.tour.name}
                    </Link>
                    <div className="text-[11px] text-[#667479] mt-0.5 tabular-nums">
                      Giá NL:{" "}
                      {formatCurrencyVND(
                        dep.priceNewAdult > 0
                          ? dep.priceNewAdult
                          : dep.priceAdult
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-xs tabular-nums whitespace-nowrap">
                    <div className="font-bold text-[#202224]">
                      {formatDateVN(dep.departureDate)}
                    </div>
                    {dep.returnDate && (
                      <div className="text-[#606060] mt-0.5">
                        Về: {formatDateVN(dep.returnDate)}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-xs">
                    <div className="font-semibold text-[#202224]">
                      {dep.departureLocation}
                    </div>
                    {(dep.airline || dep.flightOut || dep.flightBack) && (
                      <div className="text-[#4880FF] mt-0.5 space-y-0.5">
                        <div className="inline-flex items-center gap-1 font-medium">
                          <Plane className="w-3 h-3 shrink-0" />
                          <span>{dep.airline || "Chuyến bay"}</span>
                        </div>
                        {dep.flightOut && (
                          <div className="text-[11px] text-[#606060]">
                            Đi: {dep.flightOut}
                          </div>
                        )}
                        {dep.flightBack && (
                          <div className="text-[11px] text-[#606060]">
                            Về: {dep.flightBack}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-xs tabular-nums">
                    <div className="font-semibold text-[#202224]">
                      <span className="text-[#0F766E]">{dep.soldSeats}</span> /{" "}
                      <span className="text-[#B45309]">{dep.heldSeats}</span> /{" "}
                      <span className="text-[#4880FF]">
                        {dep.remainingSeats}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#667479] mt-0.5">
                      {dep.orderCount} đơn • NL {dep.stockAdult} / TE{" "}
                      {dep.stockChild} / EB {dep.stockBaby}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 min-w-[140px]">
                    <div className="flex items-center justify-between text-xs font-bold text-[#202224] tabular-nums mb-1">
                      <span>{dep.fillRate}%</span>
                      <span className="text-[11px] font-medium text-[#606060]">
                        {dep.soldSeats + dep.heldSeats}/{dep.totalCapacity}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EAECEE] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${getFillBarColor(dep.fillRate)}`}
                        style={{ width: `${Math.min(100, dep.fillRate)}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-center text-xs font-bold text-[#202224] tabular-nums">
                    {dep.totalSingleRooms}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {canViewManifest ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openManifestModal(dep.id)}
                          className="h-9 px-3 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] hover:text-[#4880FF] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Users className="w-3.5 h-3.5" />
                          Xem khách
                        </button>
                        <a
                          href={`/api/admin/departures/${encodeURIComponent(dep.id)}/manifest?format=csv`}
                          className="h-9 px-3 rounded-lg bg-[#0F766E] hover:bg-[#0D5F59] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          CSV
                        </a>
                      </div>
                    ) : (
                      <span className="text-xs text-[#667479]">—</span>
                    )}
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

      {/* Manifest Quick Viewer Modal */}
      {manifestOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setManifestOpen(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-[#E0E0E0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E0E0E0] flex items-center justify-between gap-3 bg-[#FCFDFD]">
              <div>
                <h2 className="text-base font-bold text-[#202224]">
                  Danh sách hành khách (Manifest)
                  {manifestData ? ` — ${manifestData.departure.code}` : ""}
                </h2>
                {manifestData && (
                  <p className="text-xs text-[#606060] mt-0.5">
                    {manifestData.departure.tourName} • Khởi hành{" "}
                    {formatDateVN(manifestData.departure.departureDate)} tại{" "}
                    {manifestData.departure.departureLocation} (
                    {manifestData.totalPassengers} dòng)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {manifestData && (
                  <a
                    href={`/api/admin/departures/${encodeURIComponent(manifestData.departure.id)}/manifest?format=csv`}
                    className="h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#0D5F59] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải Excel / CSV
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setManifestOpen(false)}
                  aria-label="Đóng"
                  className="w-9 h-9 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center text-[#606060]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-5">
              {manifestLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#606060]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#4880FF]" />
                  Đang tải danh sách hành khách...
                </div>
              ) : manifestError ? (
                <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 p-4 text-sm font-medium">
                  {manifestError}
                </div>
              ) : !manifestData || manifestData.rows.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#667479]">
                  Chưa có hành khách nào đặt lịch khởi hành này.
                </div>
              ) : (
                <table className="w-full min-w-[820px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F6FA] border-y border-[#E0E0E0] text-[#606060]">
                      <th className="py-2.5 px-2.5 font-bold">STT</th>
                      <th className="py-2.5 px-2.5 font-bold">Mã đơn</th>
                      <th className="py-2.5 px-2.5 font-bold">TT</th>
                      <th className="py-2.5 px-2.5 font-bold">Hành khách</th>
                      <th className="py-2.5 px-2.5 font-bold">Hạng / GT</th>
                      <th className="py-2.5 px-2.5 font-bold">Ngày sinh</th>
                      <th className="py-2.5 px-2.5 font-bold">CCCD / HC</th>
                      <th className="py-2.5 px-2.5 font-bold">Liên hệ</th>
                      <th className="py-2.5 px-2.5 font-bold">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E0E0]">
                    {manifestData.rows.map((r) => (
                      <tr key={`${r.orderCode}-${r.stt}`}>
                        <td className="py-2.5 px-2.5 tabular-nums text-[#606060]">
                          {r.stt}
                        </td>
                        <td className="py-2.5 px-2.5 font-bold text-[#4880FF] whitespace-nowrap">
                          {r.orderCode}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.paymentStatusLabel === "Đã thanh toán"
                                ? "bg-[#CCFBF1] text-[#0F766E]"
                                : "bg-amber-100 text-[#B45309]"
                            }`}
                          >
                            {r.paymentStatusLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 font-semibold text-[#202224]">
                          {r.passengerName}
                          {r.singleRoomCount > 0 && (
                            <span className="ml-1.5 text-[10px] font-bold text-[#B45309] bg-amber-50 px-1.5 py-0.5 rounded">
                              +{r.singleRoomCount} P.Đơn
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-[#606060] whitespace-nowrap">
                          {r.tierLabel}
                          {r.genderLabel ? ` • ${r.genderLabel}` : ""}
                        </td>
                        <td className="py-2.5 px-2.5 tabular-nums whitespace-nowrap">
                          {r.birthDate || "—"}
                        </td>
                        <td className="py-2.5 px-2.5 tabular-nums text-[#606060]">
                          {r.documentNumber || "—"}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <div className="font-semibold text-[#202224]">
                            {r.contactName}
                          </div>
                          <div className="text-[#606060]">{r.contactPhone}</div>
                        </td>
                        <td className="py-2.5 px-2.5 text-[#606060] max-w-[160px] truncate">
                          {r.note || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
