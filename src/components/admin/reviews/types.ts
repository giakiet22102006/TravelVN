export interface AdminReviewRow {
  id: string;
  tourId: string;
  rating: number;
  comment: string;
  isVerifiedBooking: boolean;
  aiSentiment: string;
  adminReply: string | null;
  repliedAt: string | null;
  status: "ACTIVE" | "INACTIVE" | "INITIAL";
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    avatar: string | null;
  };
  tour: {
    id: string;
    code: string;
    name: string;
    slug: string;
  };
  repliedBy?: {
    id: string;
    fullName: string;
  } | null;
}
