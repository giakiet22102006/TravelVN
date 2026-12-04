export interface AssistantPageContext {
  pageType: "home" | "tours-catalog" | "tour-detail" | "cart" | "other";
  pathname: string;
  tourSlug?: string;
  tourCode?: string;
  filters?: {
    category?: string;
    destination?: string;
    priceRange?: string;
    dealOnly?: boolean;
  };
}

export interface SearchToursArgs {
  keyword?: string;
  themeTag?:
    | "bien"
    | "nui"
    | "nuoc-ngoai"
    | "trong-nuoc"
    | "mien-bac"
    | "mien-trung"
    | "mien-nam"
    | "tat-ca";
  maxPriceVND?: number;
  minPriceVND?: number;
  departureLocation?: string;
  dealOnly?: boolean;
  sortBy?: "price-asc" | "price-desc" | "rating-desc" | "discount-desc";
  limit?: number;
}

export interface FindDeparturesWithQuoteArgs {
  keyword?: string;
  themeTag?: SearchToursArgs["themeTag"];
  adults?: number;
  children?: number;
  babies?: number;
  singleRooms?: number;
  maxTotalBudgetVND?: number;
  departureLocation?: string;
  departureMonth?: string;
  limit?: number;
}
