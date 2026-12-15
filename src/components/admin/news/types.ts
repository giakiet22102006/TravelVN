export interface AdminNewsRow {
  id: string;
  title: string;
  slug: string;
  category: string;
  avatar: string | null;
  featured: boolean;
  views: number;
  relatedDestination: string | null;
  position: number;
  status: "ACTIVE" | "INACTIVE";
  publishedAt: string;
  updatedAt: string;
}

export const NEWS_CATEGORIES = [
  "Điểm đến hot",
  "Cẩm nang du lịch",
  "Ẩm thực",
  "Kinh nghiệm săn tour",
];
