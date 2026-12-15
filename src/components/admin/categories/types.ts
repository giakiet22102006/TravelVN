export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  avatar: string | null;
  position: number;
  status: "ACTIVE" | "INACTIVE";
  parent?: { id: string; name: string } | null;
  createdBy?: { id: string; fullName: string } | null;
  updatedBy?: { id: string; fullName: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorOption {
  id: string;
  fullName: string;
}
