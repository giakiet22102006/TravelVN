export interface RoleOption {
  id: string;
  name: string;
}

export interface AdminAccountRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  positionCompany: string | null;
  avatar: string | null;
  status: "INITIAL" | "ACTIVE" | "INACTIVE";
  role: { id: string; name: string } | null;
  createdAt: string;
}
