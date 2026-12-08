"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type ClientCategoryFlatItem,
  useClientMeta,
} from "@/components/client/ClientLayoutShell";
import type { TourCardData } from "@/components/client/TourCard";
import {
  buildActiveFilterChips,
  buildApiQueryString,
  type ParsedUrlFilters,
} from "./catalogUrlUtils";
import {
  clampPrice,
  getUpcomingMonths,
  SLIDER_MAX,
  SLIDER_MIN,
  type CatalogFilterDraft,
  type CatalogQueryOverrides,
  type InitialToursResult,
} from "./types";

function toDraft(u: ParsedUrlFilters): CatalogFilterDraft {
  return {
    category: u.category,
    destination: u.destination,
    departureLocation: u.departureLocation,
    departureDate: u.departureDate,
    departureMonth: u.departureMonth,
    adult: u.adult,
    child: u.child,
    baby: u.baby,
    minPrice: u.minPrice,
    maxPrice: Math.max(u.minPrice, u.maxPrice),
    durationBucket: u.durationBucket,
    vehicle: u.vehicle,
    hotelStar: u.hotelStar,
    selectedTags: u.tags,
    dealOnly: u.deal,
  };
}

function getParamStr(
  sp: Pick<URLSearchParams, "get">,
  key: string
): string {
  return sp.get(key) || "";
}

function getParamInt(
  sp: Pick<URLSearchParams, "get">,
  key: string,
  fallback = 0
): number {
  return Number(sp.get(key) || fallback) || fallback;
}

function parseUrlFiltersFromSearchParams(
  searchParams: Pick<URLSearchParams, "get">,
  urlTags: string[]
): ParsedUrlFilters {
  const minRaw = getParamInt(searchParams, "minPrice");
  const maxRaw = getParamInt(searchParams, "maxPrice");
  const dealRaw = getParamStr(searchParams, "deal").toLowerCase();
  return {
    category: getParamStr(searchParams, "category"),
    destination:
      getParamStr(searchParams, "destination") ||
      getParamStr(searchParams, "keyword"),
    departureLocation: getParamStr(searchParams, "departureLocation"),
    departureDate: getParamStr(searchParams, "departureDate"),
    departureMonth: getParamStr(searchParams, "departureMonth"),
    adult: getParamInt(searchParams, "adult"),
    child: getParamInt(searchParams, "child"),
    baby: getParamInt(searchParams, "baby"),
    priceRange: getParamStr(searchParams, "priceRange"),
    minPrice: minRaw > 0 ? clampPrice(minRaw, SLIDER_MIN) : SLIDER_MIN,
    maxPrice: maxRaw > 0 ? clampPrice(maxRaw, SLIDER_MAX) : SLIDER_MAX,
    durationBucket: getParamStr(searchParams, "durationBucket"),
    vehicle: getParamStr(searchParams, "vehicle"),
    hotelStar: getParamInt(searchParams, "hotelStar"),
    tags: urlTags,
    deal: dealRaw === "true" || dealRaw === "1",
    sort: getParamStr(searchParams, "sort"),
    page: Math.max(1, getParamInt(searchParams, "page", 1)),
  };
}

export function useToursCatalogState(
  initialResult: InitialToursResult,
  initialQueryKey: string
) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { categories } = useClientMeta();
  const upcomingMonths = useMemo(() => getUpcomingMonths(6), []);

  const urlTagsRaw = searchParams.get("tags") || "";
  const urlTags = useMemo(
    () =>
      urlTagsRaw
        .split(",")
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean),
    [urlTagsRaw]
  );

  const urlFilters = useMemo<ParsedUrlFilters>(
    () => parseUrlFiltersFromSearchParams(searchParams, urlTags),
    [searchParams, urlTags]
  );

  const [draft, setDraft] = useState<CatalogFilterDraft>(() =>
    toDraft(urlFilters)
  );
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileFilterOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileFilterOpen]);

  const [categoryInfo, setCategoryInfo] =
    useState<ClientCategoryFlatItem | null>(initialResult.categoryInfo);
  const [tours, setTours] = useState<TourCardData[]>(initialResult.tours);
  const [total, setTotal] = useState(initialResult.total);
  const [effectivePage, setEffectivePage] = useState(
    Math.max(1, initialResult.page)
  );
  const [totalPages, setTotalPages] = useState(
    Math.max(1, initialResult.totalPages)
  );
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const lastFetchedKeyRef = useRef(initialQueryKey);

  useEffect(() => {
    setDraft(toDraft(urlFilters));
  }, [urlFilters]);

  const apiQueryString = useMemo(
    () => buildApiQueryString(urlFilters),
    [urlFilters]
  );

  useEffect(() => {
    if (apiQueryString === lastFetchedKeyRef.current && retryNonce === 0) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFetchError(null);

    fetch(`/api/client/tours?${apiQueryString}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to fetch tours");
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = apiQueryString;
        setTours(Array.isArray(data.tours) ? data.tours : []);
        setTotal(Number(data.total || 0));
        setEffectivePage(Math.max(1, Number(data.page || 1)));
        setTotalPages(Math.max(1, Number(data.totalPages || 1)));
        setCategoryInfo(data.categoryInfo ?? null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof Error ? error.message : "Unknown fetch error";
        if (message) {
          setFetchError(
            "Không thể tải danh sách tour lúc này. Vui lòng kiểm tra kết nối mạng và thử lại."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiQueryString, retryNonce]);

  const navigateWithParams = useCallback(
    (overrides: CatalogQueryOverrides) => {
      const next = new URLSearchParams();
      const base: CatalogQueryOverrides = {
        category: draft.category,
        destination: draft.destination,
        departureLocation: draft.departureLocation,
        departureDate: draft.departureDate,
        departureMonth: draft.departureMonth,
        adult: draft.adult > 0 ? draft.adult : null,
        child: draft.child > 0 ? draft.child : null,
        baby: draft.baby > 0 ? draft.baby : null,
        minPrice: draft.minPrice > SLIDER_MIN ? draft.minPrice : null,
        maxPrice: draft.maxPrice < SLIDER_MAX ? draft.maxPrice : null,
        durationBucket: draft.durationBucket,
        vehicle: draft.vehicle,
        hotelStar: draft.hotelStar > 0 ? draft.hotelStar : null,
        tags:
          draft.selectedTags.length > 0 ? draft.selectedTags.join(",") : null,
        deal: draft.dealOnly ? "true" : null,
        sort: urlFilters.sort,
        page: 1,
        ...overrides,
      };

      for (const [k, v] of Object.entries(base)) {
        if (v !== null && v !== "" && v !== false && v !== 0) {
          next.set(k, String(v));
        }
      }

      const qs = next.toString();
      router.push(`/tours${qs ? `?${qs}` : ""}`);
    },
    [router, draft, urlFilters.sort]
  );

  const updateDraft = useCallback(
    <K extends keyof CatalogFilterDraft>(
      key: K,
      value: CatalogFilterDraft[K]
    ) => {
      setDraft((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const toggleTag = useCallback((tagCode: string) => {
    setDraft((prev) => ({
      ...prev,
      selectedTags: prev.selectedTags.includes(tagCode)
        ? prev.selectedTags.filter((t) => t !== tagCode)
        : [...prev.selectedTags, tagCode],
    }));
  }, []);

  const handleApplyFilter = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setMobileFilterOpen(false);
      navigateWithParams({ priceRange: null, page: 1 });
    },
    [navigateWithParams]
  );

  const handleResetFilter = useCallback(() => {
    setDraft({
      category: "",
      destination: "",
      departureLocation: "",
      departureDate: "",
      departureMonth: "",
      adult: 0,
      child: 0,
      baby: 0,
      minPrice: SLIDER_MIN,
      maxPrice: SLIDER_MAX,
      durationBucket: "",
      vehicle: "",
      hotelStar: 0,
      selectedTags: [],
      dealOnly: false,
    });
    setMobileFilterOpen(false);
    router.push("/tours");
  }, [router]);

  const activeFilterChips = useMemo(
    () => buildActiveFilterChips(urlFilters, categories, navigateWithParams),
    [urlFilters, categories, navigateWithParams]
  );

  const pageTitle =
    categoryInfo?.name ||
    (urlFilters.deal ? "Tour Ưu Đãi Giờ Chót" : "Tất Cả Tour Du Lịch");
  const pageDescription =
    categoryInfo?.description ||
    "Khám phá hàng loạt hành trình đặc sắc trong nước và quốc tế cùng VN.TRAVEL với lịch khởi hành liên tục, dịch vụ trọn gói 5 sao và ưu đãi hấp dẫn.";
  const bannerImage =
    categoryInfo?.avatar ||
    "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1800&q=80";

  return {
    categories,
    upcomingMonths,
    urlFilters,
    draft,
    updateDraft,
    toggleTag,
    mobileFilterOpen,
    setMobileFilterOpen,
    isDesktop,
    tours,
    total,
    effectivePage,
    totalPages,
    loading,
    fetchError,
    retryFetch: () => setRetryNonce((n) => n + 1),
    navigateWithParams,
    handleApplyFilter,
    handleResetFilter,
    activeFilterChips,
    pageTitle,
    pageDescription,
    bannerImage,
  };
}
