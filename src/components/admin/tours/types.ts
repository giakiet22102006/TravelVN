export interface TourRow {
  id: string;
  code: string;
  name: string;
  avatar: string | null;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  position: number;
  status: "ACTIVE" | "INACTIVE";
  category?: { id: string; name: string } | null;
  createdBy?: { id: string; fullName: string } | null;
  updatedBy?: { id: string; fullName: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface TrashTourRow {
  id: string;
  code: string;
  name: string;
  avatar: string | null;
  priceNewAdult: number;
  priceNewChild: number;
  priceNewBaby: number;
  stockAdult: number;
  stockChild: number;
  stockBaby: number;
  position: number;
  deletedBy?: { id: string; fullName: string } | null;
  deletedAt: string | null;
}

export interface TourFilterOption {
  id: string;
  fullName?: string;
  name?: string;
}
