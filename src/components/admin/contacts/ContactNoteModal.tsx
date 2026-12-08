"use client";

import { Loader2, X } from "lucide-react";
import { getContactDisplayLabel, type ContactRow } from "./types";

interface ContactNoteModalProps {
  contact: ContactRow | null;
  noteDraft: string;
  saving: boolean;
  onChangeNote: (val: string) => void;
  onSave: (markProcessed: boolean) => void;
  onClose: () => void;
}

export function ContactNoteModal({
  contact,
  noteDraft,
  saving,
  onChangeNote,
  onSave,
  onClose,
}: ContactNoteModalProps) {
  if (!contact) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-[#E0E0E0] shadow-xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#202224]">
            Ghi chú xử lý — {getContactDisplayLabel(contact)}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg hover:bg-[#F5F6FA] flex items-center justify-center text-[#606060]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {contact.message && (
          <div className="rounded-xl bg-[#F5F6FA] border border-[#E0E0E0] p-3 text-xs text-[#202224]">
            <div className="font-bold text-[#606060] mb-1">
              Lời nhắn của khách:
            </div>
            <p className="whitespace-pre-wrap">{contact.message}</p>
          </div>
        )}

        <div>
          <label
            htmlFor="contact-admin-note"
            className="block text-xs font-bold text-[#606060] mb-1.5"
          >
            Ghi chú nội bộ CSKH
          </label>
          <textarea
            id="contact-admin-note"
            rows={4}
            value={noteDraft}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder="VD: Đã gọi báo giá lịch khởi hành 15/06, khách hẹn chốt chiều nay..."
            className="w-full p-3 rounded-xl border border-[#D5D5D5] bg-[#F5F6FA] text-sm focus:outline-none focus:border-[#4880FF] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(false)}
            className="h-10 px-4 rounded-xl border border-[#D5D5D5] bg-white hover:bg-[#F5F6FA] text-sm font-semibold text-[#202224] disabled:opacity-50"
          >
            Chỉ lưu ghi chú
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(true)}
            className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D5F59] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Lưu &amp; Đánh dấu đã liên hệ
          </button>
        </div>
      </div>
    </div>
  );
}
