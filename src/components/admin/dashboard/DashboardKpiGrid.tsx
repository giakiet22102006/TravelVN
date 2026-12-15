"use client";

import { Clock, ShoppingBag, TrendingUp, Users } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";
import type { DashboardData } from "./types";

export function DashboardKpiGrid({ data }: { data: DashboardData | null }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 xl:gap-5">
      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#606060]">Người dùng</p>
          <p className="text-[24px] 2xl:text-[28px] font-extrabold text-[#202224] mt-1.5 tabular-nums leading-tight">
            {data ? data.kpis.userCount.toLocaleString("vi-VN") : "..."}
          </p>
        </div>
        <div className="w-11 h-11 2xl:w-14 2xl:h-14 rounded-2xl bg-[#8280FF]/15 text-[#8280FF] flex items-center justify-center shrink-0">
          <Users className="w-5 h-5 2xl:w-7 2xl:h-7" />
        </div>
      </div>

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#606060]">Đơn hàng</p>
          <p className="text-[24px] 2xl:text-[28px] font-extrabold text-[#202224] mt-1.5 tabular-nums leading-tight">
            {data ? data.kpis.orderCount.toLocaleString("vi-VN") : "..."}
          </p>
        </div>
        <div className="w-11 h-11 2xl:w-14 2xl:h-14 rounded-2xl bg-[#FEC53D]/20 text-[#B45309] flex items-center justify-center shrink-0">
          <ShoppingBag className="w-5 h-5 2xl:w-7 2xl:h-7" />
        </div>
      </div>

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#606060]">
            Doanh thu thực thu
          </p>
          <p className="text-[19px] 2xl:text-[23px] font-extrabold text-[#202224] mt-1.5 tabular-nums leading-tight whitespace-nowrap">
            {data ? formatCurrencyVND(data.kpis.totalRevenue) : "..."}
          </p>
          <p className="text-[11px] font-medium text-[#0F766E] mt-1">
            Đã thanh toán &amp; chưa hoàn
          </p>
        </div>
        <div className="w-11 h-11 2xl:w-14 2xl:h-14 rounded-2xl bg-[#4AD991]/20 text-[#0F766E] flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5 2xl:w-7 2xl:h-7" />
        </div>
      </div>

      <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#606060]">
            Doanh thu chờ thu
          </p>
          <p className="text-[19px] 2xl:text-[23px] font-extrabold text-[#202224] mt-1.5 tabular-nums leading-tight whitespace-nowrap">
            {data ? formatCurrencyVND(data.kpis.pendingRevenue ?? 0) : "..."}
          </p>
          <p className="text-[11px] font-medium text-[#B45309] mt-1">
            Đơn chưa thanh toán (chưa hủy)
          </p>
        </div>
        <div className="w-11 h-11 2xl:w-14 2xl:h-14 rounded-2xl bg-[#F59E0B]/15 text-[#D97706] flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5 2xl:w-7 2xl:h-7" />
        </div>
      </div>
    </div>
  );
}
