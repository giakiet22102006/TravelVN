"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { useAdminPermissions } from "@/components/admin/AdminShell";
import { AdminForbiddenCard } from "@/components/admin/AdminForbiddenCard";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { DeparturesFilterBar } from "@/components/admin/departures/DeparturesFilterBar";
import { DeparturesTable } from "@/components/admin/departures/DeparturesTable";
import { ManifestModal } from "@/components/admin/departures/ManifestModal";
import type {
  DepartureHubRow,
  ManifestPayload,
} from "@/components/admin/departures/types";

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
  const [manifestData, setManifestData] = useState<ManifestPayload | null>(
    null
  );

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

      <DeparturesFilterBar
        fromDate={fromDate}
        toDate={toDate}
        departureLocation={departureLocation}
        search={search}
        locations={locations}
        onFromDateChange={(v) => {
          setFromDate(v);
          setPage(1);
        }}
        onToDateChange={(v) => {
          setToDate(v);
          setPage(1);
        }}
        onLocationChange={(v) => {
          setDepartureLocation(v);
          setPage(1);
        }}
        onSearchChange={setSearch}
        onResetFilters={resetFilters}
      />

      <DeparturesTable
        items={items}
        loading={loading}
        canViewManifest={canViewManifest}
        onOpenManifest={openManifestModal}
      />

      <AdminPagination
        page={page}
        totalPages={totalPages}
        startRecord={startRecord}
        endRecord={endRecord}
        total={total}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
      />

      <ManifestModal
        open={manifestOpen}
        loading={manifestLoading}
        error={manifestError}
        data={manifestData}
        onClose={() => setManifestOpen(false)}
      />
    </div>
  );
}
