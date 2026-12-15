import type { SavedTravelerItem } from "@/types/ota";

export const MAX_SAVED_TRAVELERS = 20;

export const GENDER_LABELS: Record<SavedTravelerItem["gender"], string> = {
  MALE: "Nam",
  FEMALE: "Nữ",
  OTHER: "Khác",
};

export const TIER_LABELS: Record<SavedTravelerItem["defaultTier"], string> = {
  ADULT: "Người lớn",
  CHILD: "Trẻ em",
  BABY: "Em bé",
};

export interface TravelerFormState {
  fullName: string;
  gender: SavedTravelerItem["gender"];
  birthDate: string;
  defaultTier: SavedTravelerItem["defaultTier"];
  relationship: string;
  documentNumber: string;
}

export const EMPTY_FORM: TravelerFormState = {
  fullName: "",
  gender: "MALE",
  birthDate: "",
  defaultTier: "ADULT",
  relationship: "",
  documentNumber: "",
};

export function formatBirthDateDisplay(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
