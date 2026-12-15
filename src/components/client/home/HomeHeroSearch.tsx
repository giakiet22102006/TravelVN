"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  ChevronDown,
  Headphones,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { SmartImage } from "@/components/client/SmartImage";
import { DatePickerInput } from "@/components/client/DatePickerInput";
import { SearchAutocompleteBox } from "@/components/client/SearchAutocompleteBox";

const TRUST_COMMITMENTS = [
  {
    title: "Giá trọn gói minh bạch",
    desc: "Niêm yết rõ từng hạng khách, cam kết không phụ phí ẩn.",
    icon: BadgeCheck,
  },
  {
    title: "Bảo hiểm du lịch 1 tỷ đồng",
    desc: "Bảo vệ toàn diện suốt hành trình trong nước & quốc tế.",
    icon: ShieldCheck,
  },
  {
    title: "Hoàn hủy linh hoạt",
    desc: "Chính sách đổi ngày, hoàn tiền rõ ràng theo từng mốc.",
    icon: RefreshCw,
  },
  {
    title: "Tư vấn & AI 24/7",
    desc: "Báo giá nhóm tức thì, hỗ trợ đặt tour mọi lúc mọi nơi.",
    icon: Headphones,
  },
];

export function HomeHeroSearch() {
  const router = useRouter();

  const [destination, setDestination] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [adultCount, setAdultCount] = useState(1);
  const [childCount, setChildCount] = useState(0);
  const [babyCount, setBabyCount] = useState(0);
  const [showDestinationPopup, setShowDestinationPopup] = useState(false);
  const [showDatePopup, setShowDatePopup] = useState(false);
  const [showQuantityPopup, setShowQuantityPopup] = useState(false);

  const searchWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(e.target as Node)
      ) {
        setShowDestinationPopup(false);
        setShowDatePopup(false);
        setShowQuantityPopup(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (destination.trim()) params.set("destination", destination.trim());
    if (departureDate) params.set("departureDate", departureDate);
    if (adultCount > 0) params.set("adult", String(adultCount));
    if (childCount > 0) params.set("child", String(childCount));
    if (babyCount > 0) params.set("baby", String(babyCount));
    setShowDestinationPopup(false);
    setShowDatePopup(false);
    setShowQuantityPopup(false);
    router.push(`/tours${params.toString() ? `?${params.toString()}` : ""}`);
  }

  return (
    <>
      {/* SECTION 1: Hero Banner & Smart Search */}
      <section className="relative z-20 bg-client-deep text-white">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <SmartImage
            src="/images/hero-bg.jpg"
            alt="Khám phá du lịch toàn cầu cùng VN.TRAVEL"
            targetWidth={1600}
            quality={65}
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/25 to-black/45" />
        </div>

        <div className="relative max-w-[1184px] mx-auto px-4 py-14 sm:py-20 lg:py-24">
          <div className="max-w-[920px] mx-auto text-center">
            <h1 className="text-[24px] sm:text-[34px] lg:text-[40px] font-bold leading-tight tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
              <span className="lg:whitespace-nowrap">
                Du lịch Châu Á - Khám phá Mỹ, Úc, Âu
              </span>
              <br />
              <span className="text-client-sun">Đi nơi đâu bạn muốn</span>
            </h1>
            <p className="mt-4 text-[14px] sm:text-[16px] text-white/95 font-medium drop-shadow-[0_1px_8px_rgba(0,0,0,0.35)] max-w-[640px] mx-auto leading-relaxed">
              Trải nghiệm hành trình trọn gói chuẩn 5 sao cùng VN.TRAVEL — lịch
              khởi hành linh hoạt mỗi ngày với hàng trăm ưu đãi giờ chót hấp
              dẫn.
            </p>
          </div>

          {/* Search Card (Sunlit Frosted Linen) */}
          <div
            ref={searchWrapperRef}
            className="mt-8 sm:mt-10 max-w-[980px] mx-auto bg-white/95 backdrop-blur-md rounded-[16px] p-3 sm:p-4 border border-white/80 shadow-[0_18px_44px_rgba(22,34,41,0.18)]"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch"
            >
              <SearchAutocompleteBox
                value={destination}
                onChange={setDestination}
                open={showDestinationPopup}
                onOpenChange={(nextOpen) => {
                  setShowDestinationPopup(nextOpen);
                  if (nextOpen) {
                    setShowDatePopup(false);
                    setShowQuantityPopup(false);
                  }
                }}
              />

              <DatePickerInput
                value={departureDate}
                onChange={setDepartureDate}
                open={showDatePopup}
                onOpenChange={(nextOpen) => {
                  setShowDatePopup(nextOpen);
                  if (nextOpen) {
                    setShowDestinationPopup(false);
                    setShowQuantityPopup(false);
                  }
                }}
              />

              <div className="md:col-span-3 relative">
                <button
                  type="button"
                  aria-label="Chọn số lượng hành khách"
                  onClick={() => {
                    setShowQuantityPopup((v) => !v);
                    setShowDestinationPopup(false);
                    setShowDatePopup(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setShowQuantityPopup(false);
                  }}
                  className="w-full bg-surface-page hover:bg-white border border-border-subtle rounded-[10px] h-[54px] px-3 flex items-center justify-between gap-2 text-ink text-left focus:outline-none focus:bg-white focus:border-client-primary focus-visible:ring-2 focus-visible:ring-client-primary/20 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Users className="w-5 h-5 text-client-primary shrink-0" />
                    <span className="min-w-0 block">
                      <span className="block text-[10px] text-ink-muted leading-none mb-0.5">
                        Số lượng
                      </span>
                      <span className="block text-[13px] font-medium whitespace-nowrap tabular-nums">
                        {adultCount + childCount + babyCount} Khách
                      </span>
                    </span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
                </button>

                {showQuantityPopup && (
                  <div className="absolute right-0 top-[62px] w-[260px] bg-white rounded-[12px] shadow-[0_20px_48px_rgba(22,34,41,0.18)] border border-border-subtle p-4 z-30 text-ink space-y-3">
                    {[
                      {
                        label: "Người lớn",
                        sub: "Từ 12 tuổi trở lên",
                        val: adultCount,
                        min: 1,
                        setVal: setAdultCount,
                      },
                      {
                        label: "Trẻ em",
                        sub: "Từ 5 - 11 tuổi",
                        val: childCount,
                        min: 0,
                        setVal: setChildCount,
                      },
                      {
                        label: "Em bé",
                        sub: "Dưới 5 tuổi",
                        val: babyCount,
                        min: 0,
                        setVal: setBabyCount,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-[13px] font-semibold">
                            {row.label}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            {row.sub}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Giảm ${row.label}`}
                            onClick={() =>
                              row.setVal(Math.max(row.min, row.val - 1))
                            }
                            className="w-7 h-7 rounded border border-border-strong flex items-center justify-center hover:border-client-primary hover:text-client-primary transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-5 text-center text-[13px] font-bold tabular-nums">
                            {row.val}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tăng ${row.label}`}
                            onClick={() => row.setVal(row.val + 1)}
                            className="w-7 h-7 rounded border border-border-strong flex items-center justify-center hover:border-client-primary hover:text-client-primary transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full h-[54px] rounded-[10px] bg-client-primary hover:bg-client-primary-hover text-white font-semibold text-[15px] flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <Search className="w-4 h-4" />
                  <span>Tìm Kiếm</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* TRUST VALUE STRIP: 4 Cam kết Vàng VN.TRAVEL */}
      <section className="max-w-[1184px] mx-auto px-4 mt-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {TRUST_COMMITMENTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white rounded-[14px] border border-border-subtle p-4 flex items-start gap-3 shadow-[0_2px_10px_rgba(22,34,41,0.05)]"
              >
                <div className="w-10 h-10 rounded-[10px] bg-client-soft border border-client-border text-client-primary flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[14px] font-bold text-ink leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-[12px] text-ink-muted mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
