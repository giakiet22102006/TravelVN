"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Plus, UserCheck, Users } from "lucide-react";
import { useClientMeta } from "@/components/client/ClientLayoutShell";
import { AccountSidebar } from "@/components/client/AccountSidebar";
import { DeleteTravelerModal } from "@/components/client/account/travelers/DeleteTravelerModal";
import { TravelerCard } from "@/components/client/account/travelers/TravelerCard";
import { TravelerFormModal } from "@/components/client/account/travelers/TravelerFormModal";
import {
  EMPTY_FORM,
  MAX_SAVED_TRAVELERS,
  type TravelerFormState,
} from "@/components/client/account/travelers/types";
import type { SavedTravelerItem } from "@/types/ota";

export default function SavedTravelersPage() {
  const { currentUser } = useClientMeta();
  const [travelers, setTravelers] = useState<SavedTravelerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTraveler, setEditingTraveler] =
    useState<SavedTravelerItem | null>(null);
  const [form, setForm] = useState<TravelerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [confirmDeleteTraveler, setConfirmDeleteTraveler] =
    useState<SavedTravelerItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchTravelers = useCallback(async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/client/account/travelers");
      if (!res.ok) {
        setTravelers([]);
        return;
      }
      const data = await res.json();
      setTravelers(Array.isArray(data.travelers) ? data.travelers : []);
    } catch {
      setTravelers([]);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchTravelers();
  }, [fetchTravelers]);

  useEffect(() => {
    if (!dialogOpen && !confirmDeleteTraveler) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (dialogOpen && !submitting) {
        setDialogOpen(false);
      } else if (confirmDeleteTraveler && !deletingId) {
        setConfirmDeleteTraveler(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dialogOpen, submitting, confirmDeleteTraveler, deletingId]);

  function openCreateModal() {
    setEditingTraveler(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setDialogOpen(true);
  }

  function openEditModal(traveler: SavedTravelerItem) {
    setEditingTraveler(traveler);
    setForm({
      fullName: traveler.fullName,
      gender: traveler.gender,
      birthDate: traveler.birthDate,
      defaultTier: traveler.defaultTier,
      relationship: traveler.relationship ?? "",
      documentNumber: traveler.documentNumber ?? "",
    });
    setFormError("");
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFeedback(null);

    const trimmedName = form.fullName.trim().replace(/\s+/g, " ");
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError("Họ tên hành khách phải từ 2 đến 100 ký tự.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.birthDate)) {
      setFormError("Vui lòng chọn ngày sinh hợp lệ.");
      return;
    }
    const trimmedDoc = form.documentNumber.trim();
    if (trimmedDoc.length > 30) {
      setFormError("Số CCCD / Hộ chiếu không được vượt quá 30 ký tự.");
      return;
    }
    const trimmedRel = form.relationship.trim();
    if (trimmedRel.length > 50) {
      setFormError("Quan hệ không được vượt quá 50 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingTraveler
        ? `/api/client/account/travelers/${encodeURIComponent(editingTraveler.id)}`
        : "/api/client/account/travelers";
      const method = editingTraveler ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          gender: form.gender,
          birthDate: form.birthDate,
          defaultTier: form.defaultTier,
          relationship: trimmedRel || null,
          documentNumber: trimmedDoc || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.message || "Không thể lưu thông tin hành khách.");
        return;
      }

      setDialogOpen(false);
      setFeedback({
        type: "success",
        text:
          data.message ||
          (editingTraveler
            ? "Cập nhật hành khách thành công!"
            : "Đã thêm hành khách vào sổ!"),
      });
      await fetchTravelers();
    } catch {
      setFormError("Không thể kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete(traveler: SavedTravelerItem) {
    setDeletingId(traveler.id);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/client/account/travelers/${encodeURIComponent(traveler.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.message || "Không thể xóa hành khách.",
        });
        setConfirmDeleteTraveler(null);
        return;
      }
      setConfirmDeleteTraveler(null);
      setFeedback({
        type: "success",
        text: data.message || "Đã xóa hành khách khỏi sổ!",
      });
      await fetchTravelers();
    } catch {
      setFeedback({
        type: "error",
        text: "Không thể kết nối máy chủ.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  if (!currentUser) {
    return (
      <div className="max-w-[680px] mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-[16px] border border-subtle p-8 shadow-sm space-y-4">
          <UserCheck className="w-12 h-12 mx-auto text-client-primary" />
          <h1 className="text-[22px] font-bold text-ink">
            Đăng nhập để quản lý Sổ hành khách
          </h1>
          <p className="text-[14px] text-ink-muted">
            Lưu sẵn thông tin người thân và bạn đồng hành để điền nhanh chỉ
            trong 1 chạm khi đặt tour.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/login?next=/account/travelers"
              className="px-6 py-2.5 rounded-[10px] bg-client-primary text-white font-semibold text-[14px] hover:bg-client-primary-hover transition-colors"
            >
              Đăng Nhập
            </Link>
            <Link
              href="/register"
              className="px-6 py-2.5 rounded-[10px] border border-strong text-ink font-semibold text-[14px] hover:border-client-primary hover:text-client-primary transition-colors"
            >
              Đăng Ký
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isAtQuota = travelers.length >= MAX_SAVED_TRAVELERS;
  const todayVN = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  return (
    <div className="max-w-[1120px] mx-auto px-4 py-8 sm:py-10">
      <h1 className="text-[24px] sm:text-[28px] font-bold text-ink mb-6">
        Sổ Hành Khách
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <AccountSidebar />
        </div>

        <div className="lg:col-span-8 space-y-5">
          {/* Header & Quota Bar */}
          <div className="bg-white rounded-[16px] border border-subtle p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-bold text-ink">
                  Danh sách hành khách đã lưu
                </h2>
                <span
                  className={`text-[12px] font-semibold px-2.5 py-0.5 rounded-full border tabular-nums ${
                    isAtQuota
                      ? "bg-status-warn-bg border-status-warn-border text-status-warn"
                      : "bg-client-soft border-client-border text-client-primary"
                  }`}
                >
                  {travelers.length} / {MAX_SAVED_TRAVELERS} hành khách
                </span>
              </div>
              <p className="text-[13px] text-ink-muted">
                Dùng để tự động điền thông tin hành khách ở bước thanh toán giỏ
                hàng.
              </p>
            </div>

            <button
              type="button"
              disabled={isAtQuota || loading}
              onClick={openCreateModal}
              className="px-4 h-[42px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm hành khách</span>
            </button>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`p-3.5 rounded-[10px] text-[13px] font-medium flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-status-success-bg text-status-success border border-status-success-border"
                  : "bg-status-danger-bg text-status-danger border border-status-danger-border"
              }`}
            >
              {feedback.type === "success" && (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[136px] rounded-[16px] bg-surface-muted border border-subtle animate-pulse"
                />
              ))}
            </div>
          ) : travelers.length === 0 ? (
            <div className="bg-white rounded-[16px] border border-subtle p-10 text-center shadow-sm space-y-3">
              <Users className="w-12 h-12 mx-auto text-ink-muted" />
              <p className="text-[16px] font-bold text-ink">
                Chưa có hành khách nào được lưu
              </p>
              <p className="text-[13px] text-ink-muted max-w-md mx-auto">
                Lưu sẵn họ tên, ngày sinh và số giấy tờ của bạn hoặc người thân
                để điền nhanh trong 1 chạm ở trang đặt tour.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-2 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white text-[14px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-client-primary/40"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm hành khách đầu tiên</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {travelers.map((t) => (
                <TravelerCard
                  key={t.id}
                  traveler={t}
                  onEdit={openEditModal}
                  onDelete={setConfirmDeleteTraveler}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {dialogOpen && (
        <TravelerFormModal
          editingTraveler={editingTraveler}
          form={form}
          setForm={setForm}
          formError={formError}
          submitting={submitting}
          todayVN={todayVN}
          onClose={() => setDialogOpen(false)}
          onSubmit={handleSubmit}
        />
      )}

      {confirmDeleteTraveler && (
        <DeleteTravelerModal
          traveler={confirmDeleteTraveler}
          isDeleting={deletingId === confirmDeleteTraveler.id}
          onClose={() => setConfirmDeleteTraveler(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
