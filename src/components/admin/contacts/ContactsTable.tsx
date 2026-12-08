"use client";

import { ContactStatus } from "@prisma/client";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Mail,
  MessageSquareText,
  Phone,
  Trash2,
} from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import {
  CONTACT_STATUS_BADGE_CLASSES,
  CONTACT_STATUS_LABELS,
} from "@/lib/permissions";
import {
  TYPE_BADGE_CLASSES,
  TYPE_LABELS,
  getContactDisplayLabel,
  type ContactRow,
} from "./types";

interface ContactsTableProps {
  items: ContactRow[];
  loading: boolean;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  selectedIds: string[];
  togglingId: string | null;
  onSelectAll: (checked: boolean) => void;
  onToggleSelect: (id: string) => void;
  onOpenNote: (contact: ContactRow) => void;
  onToggleStatus: (contact: ContactRow) => void;
  onRequestDelete: (id: string, label: string) => void;
  page: number;
  total: number;
  totalPages: number;
  startRecord: number;
  endRecord: number;
  onPageChange: (nextPage: number) => void;
}

export function ContactsTable({
  items,
  loading,
  canBulk,
  canEdit,
  canDelete,
  selectedIds,
  togglingId,
  onSelectAll,
  onToggleSelect,
  onOpenNote,
  onToggleStatus,
  onRequestDelete,
  page,
  total,
  totalPages,
  startRecord,
  endRecord,
  onPageChange,
}: ContactsTableProps) {
  const colSpan = canBulk ? 7 : 6;
  const allSelected = items.length > 0 && selectedIds.length === items.length;

  return (
    <>
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse">
          <thead>
            <tr className="bg-[#FCFDFD] border-b border-[#E0E0E0] text-xs font-extrabold uppercase text-[#202224]">
              {canBulk && (
                <th className="py-3.5 px-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả liên hệ"
                    checked={allSelected}
                    onChange={(e) => onSelectAll(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#4880FF]"
                  />
                </th>
              )}
              <th className="py-3.5 px-2.5 whitespace-nowrap">Phân loại</th>
              <th className="py-3.5 px-2.5">Khách hàng</th>
              <th className="py-3.5 px-2.5">Nội dung / Tour quan tâm</th>
              <th className="py-3.5 px-2.5 text-center whitespace-nowrap">
                Trạng thái
              </th>
              <th className="py-3.5 px-2.5 whitespace-nowrap">Ngày tạo</th>
              {(canEdit || canDelete) && (
                <th className="py-3.5 px-3 text-center whitespace-nowrap">
                  Hành động
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E0E0E0] text-sm">
            {loading ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="py-10 text-center text-[#667479]"
                >
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td
                  colSpan={colSpan}
                  className="py-10 text-center text-[#667479]"
                >
                  Không có thông tin liên hệ nào phù hợp.
                </td>
              </tr>
            ) : (
              items.map((c) => (
                <ContactTableRow
                  key={c.id}
                  contact={c}
                  canBulk={canBulk}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  selected={selectedIds.includes(c.id)}
                  toggling={togglingId === c.id}
                  onToggleSelect={() => onToggleSelect(c.id)}
                  onOpenNote={() => onOpenNote(c)}
                  onToggleStatus={() => onToggleStatus(c)}
                  onRequestDelete={(label) => onRequestDelete(c.id, label)}
                />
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
            onClick={() => onPageChange(Math.max(1, page - 1))}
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
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            className="h-9 px-3 rounded-lg bg-white border border-[#D5D5D5] hover:border-[#4880FF] disabled:opacity-40 inline-flex items-center gap-1"
          >
            Sau
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}

interface ContactTableRowProps {
  contact: ContactRow;
  canBulk: boolean;
  canEdit: boolean;
  canDelete: boolean;
  selected: boolean;
  toggling: boolean;
  onToggleSelect: () => void;
  onOpenNote: () => void;
  onToggleStatus: () => void;
  onRequestDelete: (label: string) => void;
}

function ContactContentCell({ contact }: { contact: ContactRow }) {
  const scheduleParts = [
    contact.departureDate ? `Dự kiến đi: ${contact.departureDate}` : "",
    contact.guestCount ? `${contact.guestCount} khách` : "",
  ].filter(Boolean);

  return (
    <td className="py-3.5 px-3 text-xs space-y-1 max-w-[300px]">
      {contact.tourName && (
        <div className="font-bold text-[#202224]">Tour: {contact.tourName}</div>
      )}
      {scheduleParts.length > 0 && (
        <div className="text-[#606060]">{scheduleParts.join(" • ")}</div>
      )}
      {contact.message && (
        <p className="text-[#202224] line-clamp-2 leading-relaxed">
          {contact.message}
        </p>
      )}
      {contact.adminNote && (
        <div className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
          <strong>Ghi chú CSKH:</strong> {contact.adminNote}
        </div>
      )}
      {!contact.tourName && !contact.message && !contact.adminNote && (
        <span className="text-[#667479] italic">
          Đăng ký nhận bản tin khuyến mãi
        </span>
      )}
    </td>
  );
}

function ContactTableRow({
  contact: c,
  canBulk,
  canEdit,
  canDelete,
  selected,
  toggling,
  onToggleSelect,
  onOpenNote,
  onToggleStatus,
  onRequestDelete,
}: ContactTableRowProps) {
  const label = getContactDisplayLabel(c);
  const isProcessed = c.status === ContactStatus.PROCESSED;

  return (
    <tr className="hover:bg-[#F5F6FA]/60 align-top">
      {canBulk && (
        <td className="py-3.5 px-4">
          <input
            type="checkbox"
            aria-label={`Chọn liên hệ ${label}`}
            checked={selected}
            onChange={onToggleSelect}
            className="w-4 h-4 rounded accent-[#4880FF]"
          />
        </td>
      )}
      <td className="py-3.5 px-3 whitespace-nowrap">
        <span
          className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold ${
            TYPE_BADGE_CLASSES[c.type] || TYPE_BADGE_CLASSES.NEWSLETTER
          }`}
        >
          {TYPE_LABELS[c.type] || c.type}
        </span>
      </td>
      <td className="py-3.5 px-3 text-xs space-y-1">
        {c.fullName && (
          <div className="font-bold text-sm text-[#202224]">{c.fullName}</div>
        )}
        {c.phone && (
          <div className="inline-flex items-center gap-1.5 text-[#4880FF] font-semibold">
            <Phone className="w-3.5 h-3.5 shrink-0" />
            <a href={`tel:${c.phone}`} className="hover:underline">
              {c.phone}
            </a>
          </div>
        )}
        {c.email && (
          <div className="flex items-center gap-1.5 text-[#606060]">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium break-all">{c.email}</span>
          </div>
        )}
      </td>
      <ContactContentCell contact={c} />
      <td className="py-3.5 px-3 text-center whitespace-nowrap">
        <span
          className={`inline-block whitespace-nowrap px-3 py-1 rounded-md text-xs font-bold ${
            CONTACT_STATUS_BADGE_CLASSES[c.status]
          }`}
        >
          {CONTACT_STATUS_LABELS[c.status]}
        </span>
      </td>
      <td className="py-3.5 px-3 text-xs font-semibold text-[#606060] whitespace-nowrap">
        <div>{formatDateTimeVN(c.createdAt)}</div>
        {c.processedAt && (
          <div className="text-[11px] text-[#0F766E] mt-0.5">
            XL: {formatDateTimeVN(c.processedAt)}
          </div>
        )}
      </td>
      {(canEdit || canDelete) && (
        <td className="py-3.5 px-4 text-center whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={onOpenNote}
                  className="h-9 px-2.5 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:border-[#4880FF] text-[#202224] hover:text-[#4880FF] text-xs font-semibold inline-flex items-center gap-1"
                  title="Ghi chú xử lý"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  Ghi chú
                </button>
                <button
                  type="button"
                  disabled={toggling}
                  onClick={onToggleStatus}
                  className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                    isProcessed
                      ? "border-[#D5D5D5] bg-[#FAFBFD] text-[#606060] hover:bg-amber-50 hover:text-[#B45309]"
                      : "border-[#CCFBF1] bg-[#CCFBF1] text-[#0F766E] hover:opacity-90"
                  }`}
                  title={
                    isProcessed
                      ? "Chuyển lại chưa xử lý"
                      : "Đánh dấu đã liên hệ"
                  }
                >
                  {toggling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isProcessed ? (
                    <Clock className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isProcessed ? "Chưa xử lý" : "Đã liên hệ"}</span>
                </button>
              </>
            )}

            {canDelete && (
              <button
                type="button"
                onClick={() => onRequestDelete(label)}
                className="p-2 rounded-lg border border-[#D5D5D5] bg-[#FAFBFD] hover:bg-red-50 text-[#B91C1C]"
                title="Xóa"
                aria-label={`Xóa liên hệ ${label}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </td>
      )}
    </tr>
  );
}
