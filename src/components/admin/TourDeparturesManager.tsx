"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, Plus } from "lucide-react";
import { formatDateVN } from "@/lib/format";
import { ConfirmModal } from "./ConfirmModal";
import { DepartureForm } from "./tour-departures/DepartureForm";
import { DeparturesListTable } from "./tour-departures/DeparturesListTable";
import {
  DEFAULT_DEPARTURE_FORM,
  type DepartureFormState,
  type DepartureItem,
  departureItemToFormState,
} from "./tour-departures/types";

interface TourDeparturesManagerProps {
  tourId: string;
  tourCode?: string;
  onDeparturesChange?: (count: number) => void;
  onMutated?: () => void;
}

export function TourDeparturesManager({
  tourId,
  tourCode,
  onDeparturesChange,
  onMutated,
}: TourDeparturesManagerProps) {
  const [departures, setDepartures] = useState<DepartureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<DepartureFormState>(DEFAULT_DEPARTURE_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteDep, setConfirmDeleteDep] =
    useState<DepartureItem | null>(null);

  const loadDepartures = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/tours/${tourId}/departures`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Không thể tải lịch khởi hành");
      }
      const items = Array.isArray(data.items) ? data.items : [];
      setDepartures(items);
      onDeparturesChange?.(items.length);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Lỗi tải lịch khởi hành"
      );
    } finally {
      setLoading(false);
    }
  }, [tourId, onDeparturesChange]);

  useEffect(() => {
    if (tourId) {
      loadDepartures();
    }
  }, [tourId, loadDepartures]);

  function openCreateForm() {
    setEditingId(null);
    setForm(DEFAULT_DEPARTURE_FORM);
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEditForm(dep: DepartureItem) {
    setEditingId(dep.id);
    setForm(departureItemToFormState(dep));
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function handleFormChange<K extends keyof DepartureFormState>(
    key: K,
    value: DepartureFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const endpoint = editingId
        ? `/api/admin/tours/${tourId}/departures/${editingId}`
        : `/api/admin/tours/${tourId}/departures`;
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code.trim() || undefined,
          departureDate: form.departureDate,
          returnDate: form.returnDate || null,
          departureLocation: form.departureLocation,
          airline: form.airline.trim() || null,
          flightOut: form.flightOut.trim() || null,
          flightBack: form.flightBack.trim() || null,
          hotelStar: form.hotelStar,
          priceAdult: form.priceAdult,
          priceChild: form.priceChild,
          priceBaby: form.priceBaby,
          priceNewAdult: form.priceNewAdult,
          priceNewChild: form.priceNewChild,
          priceNewBaby: form.priceNewBaby,
          singleRoomSurcharge: form.singleRoomSurcharge,
          stockAdult: form.stockAdult,
          stockChild: form.stockChild,
          stockBaby: form.stockBaby,
          status: form.status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể lưu lịch khởi hành");
        return;
      }

      setNotice(data.message || "Đã lưu lịch khởi hành!");
      setFormOpen(false);
      setEditingId(null);
      await loadDepartures();
      onMutated?.();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(dep: DepartureItem) {
    setDeletingId(dep.id);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `/api/admin/tours/${tourId}/departures/${dep.id}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Không thể xóa lịch khởi hành");
        return;
      }
      setNotice(data.message || `Đã xóa lịch ${dep.code}`);
      await loadDepartures();
      onMutated?.();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setDeletingId(null);
      setConfirmDeleteDep(null);
    }
  }

  return (
    <section className="bg-white rounded-[14px] border border-[#E0E0E0] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E0E0E0]">
        <div>
          <h2 className="text-lg font-bold text-[#202224] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#4880FF]" />
            <span>
              Quản lý Lịch khởi hành &amp; Giá theo ngày{" "}
              {tourCode ? `(${tourCode})` : ""}
            </span>
          </h2>
          <p className="text-xs text-[#606060] mt-1">
            Mọi thay đổi ở đây tự động đồng bộ giá thấp nhất, ngày khởi hành
            gần nhất và tổng số chỗ lên Tour cha.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="h-10 px-4 rounded-lg bg-[#4880FF] hover:bg-[#3a6ce0] text-white text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm lịch khởi hành</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 font-medium">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 font-semibold">
          {notice}
        </div>
      )}

      {formOpen && (
        <DepartureForm
          editingId={editingId}
          form={form}
          saving={saving}
          onChange={handleFormChange}
          onSubmit={handleSave}
          onClose={() => setFormOpen(false)}
        />
      )}

      <DeparturesListTable
        departures={departures}
        loading={loading}
        deletingId={deletingId}
        onEdit={openEditForm}
        onRequestDelete={setConfirmDeleteDep}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteDep)}
        title="Xác nhận xóa lịch khởi hành"
        description={
          confirmDeleteDep
            ? `Bạn có chắc muốn xóa lịch khởi hành "${confirmDeleteDep.code}" (${formatDateVN(confirmDeleteDep.departureDate)})? Nếu lịch đang có đơn đặt chỗ hoạt động, hệ thống sẽ từ chối xóa để bảo vệ dữ liệu đơn hàng.`
            : ""
        }
        confirmLabel="Xóa lịch khởi hành"
        loading={Boolean(deletingId)}
        onCancel={() => {
          if (!deletingId) setConfirmDeleteDep(null);
        }}
        onConfirm={() => {
          if (confirmDeleteDep) {
            void handleDelete(confirmDeleteDep);
          }
        }}
      />
    </section>
  );
}
