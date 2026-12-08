import { ContactStatus, ContactType } from "@prisma/client";

export interface ContactRow {
  id: string;
  type: ContactType;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  tourId: string | null;
  tourName: string | null;
  departureDate: string | null;
  guestCount: number | null;
  message: string | null;
  adminNote: string | null;
  status: ContactStatus;
  processedAt: string | null;
  createdAt: string;
}

export type ConfirmAction =
  | { kind: "delete-one"; id: string; label: string }
  | { kind: "bulk-delete"; count: number }
  | null;

export const TYPE_LABELS: Record<ContactType, string> = {
  TOUR_INQUIRY: "Tư vấn tour",
  CALLBACK: "Yêu cầu gọi lại",
  NEWSLETTER: "Bản tin",
};

export const TYPE_BADGE_CLASSES: Record<ContactType, string> = {
  TOUR_INQUIRY: "bg-[#EAF2FF] text-[#1D4ED8]",
  CALLBACK: "bg-[#FEF3C7] text-[#B45309]",
  NEWSLETTER: "bg-[#F3F4F6] text-[#4B5563]",
};

export function getContactDisplayLabel(c: ContactRow): string {
  return c.fullName || c.phone || c.email || "Liên hệ";
}
