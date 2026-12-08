"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { ImageUploadBox } from "./ImageUploadBox";
import { TourDeparturesManager } from "./TourDeparturesManager";
import { TourMetaFields } from "./TourMetaFields";
import { TourPoliciesFields } from "./TourPoliciesFields";
import { enhanceImageUrl } from "@/lib/image-quality";
import {
  buildIndentedCategories,
  buildTourSubmitPayload,
  createInitialTourState,
  extractHydratedTourPatch,
  validateTourPrices,
  type CategoryOption,
  type TourFormValues,
} from "./tour-form/tourFormState";
import { TourGallerySection } from "./tour-form/TourGallerySection";
import { TourPricingSection } from "./tour-form/TourPricingSection";
import { TourSchedulesSection } from "./tour-form/TourSchedulesSection";

export interface TourScheduleItem {
  title: string;
  description: string;
}

export interface TourFormData {
  id?: string;
  code?: string;
  name: string;
  categoryId: string;
  position: number;
  status: "ACTIVE" | "INACTIVE";
  avatar: string;
  images: string[];
  priceAdult: number;
  priceChild: number;
  priceBaby: number;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  locations: string[];
  time: string;
  vehicle: string;
  departureDate: string;
  information: string;
  schedules: TourScheduleItem[];
  durationDays?: number;
  hotelStar?: number;
  singleRoomSurcharge?: number;
  tags?: string[];
  inclusions?: string[];
  exclusions?: string[];
  pickupPoints?: string[];
  visaNotes?: string;
}

interface TourFormProps {
  mode: "create" | "edit";
  initialData?: TourFormData;
}

export function TourForm({ mode, initialData }: TourFormProps) {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [form, setForm] = useState<TourFormValues>(() =>
    createInitialTourState(initialData)
  );
  const [departureCount, setDepartureCount] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const hasDepartures = mode === "edit" && departureCount > 0;

  const patchForm = useCallback((patch: Partial<TourFormValues>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  }, []);

  const hydrateTourMeta = useCallback(async (tourId: string) => {
    try {
      const res = await fetch(`/api/admin/tours/${tourId}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.item) return;

      const item = data.item as Record<string, unknown>;
      const countObj = item._count as { departures?: number } | undefined;
      if (typeof countObj?.departures === "number") {
        setDepartureCount(countObj.departures);
      }
      setForm((prev) => ({ ...prev, ...extractHydratedTourPatch(item) }));
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(
          (prev) => prev || `Không thể đồng bộ thuộc tính tour: ${err.message}`
        );
      }
    }
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData?.id) {
      void hydrateTourMeta(initialData.id);
    }
  }, [mode, initialData?.id, hydrateTourMeta]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/categories?all=true")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Không thể tải danh mục");
        return data;
      })
      .then((data) => {
        if (!active || !Array.isArray(data.items)) return;
        setCategories(data.items);
        const firstId = data.items[0]?.id || "";
        if (firstId) {
          setForm((prev) =>
            prev.categoryId ? prev : { ...prev, categoryId: firstId }
          );
        }
      })
      .catch((err: unknown) => {
        if (active && err instanceof Error) {
          setError((prev) => prev || err.message);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const categoryOptions = buildIndentedCategories(categories);

  function toggleLocation(loc: string) {
    setForm((prev) => ({
      ...prev,
      locations: prev.locations.includes(loc)
        ? prev.locations.filter((item) => item !== loc)
        : [...prev.locations, loc],
    }));
  }

  function addScheduleItem() {
    setForm((prev) => ({
      ...prev,
      schedules: [...prev.schedules, { title: "", description: "" }],
    }));
  }

  function updateSchedule(
    index: number,
    field: "title" | "description",
    value: string
  ) {
    setForm((prev) => ({
      ...prev,
      schedules: prev.schedules.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function removeSchedule(index: number) {
    setForm((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((_, idx) => idx !== index),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!hasDepartures) {
      const priceErr = validateTourPrices(form);
      if (priceErr) {
        setError(priceErr);
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "create"
          ? "/api/admin/tours"
          : `/api/admin/tours/${initialData?.id}`;
      const method = mode === "create" ? "POST" : "PUT";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildTourSubmitPayload(form, enhanceImageUrl)),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Có lỗi xảy ra");
        return;
      }
      router.push("/admin/tours");
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl sm:text-[32px] font-bold text-[#202224]">
          {mode === "create" ? "Tạo tour" : "Chỉnh sửa tour"}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-[14px] border border-[#E0E0E0] p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 font-medium">
            {error}
          </div>
        )}

        {/* Row 1: Tên tour, Danh mục, Vị trí, Trạng thái */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold text-[#606060] mb-2">
              Tên tour <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => patchForm({ name: e.target.value })}
              placeholder="Ví dụ: Tour Hạ Long 3N2Đ"
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#606060] mb-2">
              Danh mục <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={form.categoryId}
              onChange={(e) => patchForm({ categoryId: e.target.value })}
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
            >
              <option value="">-- Chọn danh mục --</option>
              {categoryOptions.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#606060] mb-2">
              Vị trí
            </label>
            <input
              type="number"
              min={1}
              value={form.position}
              onChange={(e) =>
                patchForm({ position: Math.max(1, Number(e.target.value)) })
              }
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#606060] mb-2">
              Trạng thái
            </label>
            <select
              value={form.status}
              onChange={(e) =>
                patchForm({
                  status:
                    e.target.value === "INACTIVE" ? "INACTIVE" : "ACTIVE",
                })
              }
              className="w-full h-11 px-4 rounded-lg border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Tạm dừng</option>
            </select>
          </div>
        </div>

        <ImageUploadBox
          label="Ảnh đại diện"
          value={form.avatar}
          onChange={(avatar) => patchForm({ avatar })}
        />

        <TourGallerySection
          images={form.images}
          onChange={(images) => patchForm({ images })}
        />

        <TourPricingSection
          form={form}
          hasDepartures={hasDepartures}
          departureCount={departureCount}
          onPatch={patchForm}
          onToggleLocation={toggleLocation}
        />

        <TourMetaFields
          durationDays={form.durationDays}
          hotelStar={form.hotelStar}
          singleRoomSurcharge={form.singleRoomSurcharge}
          tagsInput={form.tagsInput}
          hasDepartures={hasDepartures}
          onDurationDaysChange={(durationDays) => patchForm({ durationDays })}
          onHotelStarChange={(hotelStar) => patchForm({ hotelStar })}
          onSingleRoomSurchargeChange={(singleRoomSurcharge) =>
            patchForm({ singleRoomSurcharge })
          }
          onTagsInputChange={(tagsInput) => patchForm({ tagsInput })}
        />

        <TourPoliciesFields
          inclusionsText={form.inclusionsText}
          exclusionsText={form.exclusionsText}
          pickupPointsText={form.pickupPointsText}
          visaNotes={form.visaNotes}
          onInclusionsChange={(inclusionsText) => patchForm({ inclusionsText })}
          onExclusionsChange={(exclusionsText) => patchForm({ exclusionsText })}
          onPickupPointsChange={(pickupPointsText) =>
            patchForm({ pickupPointsText })
          }
          onVisaNotesChange={(visaNotes) => patchForm({ visaNotes })}
        />

        <TourSchedulesSection
          information={form.information}
          schedules={form.schedules}
          onInformationChange={(information) => patchForm({ information })}
          onAddSchedule={addScheduleItem}
          onUpdateSchedule={updateSchedule}
          onRemoveSchedule={removeSchedule}
        />

        <div className="flex flex-col items-center gap-4 pt-3">
          <button
            type="submit"
            disabled={submitting}
            className="px-10 h-12 rounded-xl bg-[#4880FF] hover:bg-[#3a6ce0] text-white font-bold text-base transition-colors flex items-center gap-2 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "create" ? "Tạo tour" : "Cập nhật"}
          </button>

          <Link
            href="/admin/tours"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4880FF] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại danh sách
          </Link>
        </div>
      </form>

      {mode === "edit" && initialData?.id && (
        <TourDeparturesManager
          tourId={initialData.id}
          tourCode={initialData.code}
          onDeparturesChange={setDepartureCount}
          onMutated={() => {
            if (initialData.id) void hydrateTourMeta(initialData.id);
          }}
        />
      )}
    </div>
  );
}
