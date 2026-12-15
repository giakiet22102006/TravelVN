"use client";

import { formatCurrencyVND } from "@/lib/format";
import type { DashboardData } from "./types";

function formatMonthDisplay(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  return m && y ? `Tháng ${m}/${y}` : monthKey;
}

interface DashboardRevenueChartProps {
  data: DashboardData | null;
  loading: boolean;
  activeMonth: string;
  hoveredIdx: number | null;
  onSelectMonth: (month: string) => void;
  onHoverIdx: (idx: number | null) => void;
}

export function DashboardRevenueChart({
  data,
  loading,
  activeMonth,
  hoveredIdx,
  onSelectMonth,
  onHoverIdx,
}: DashboardRevenueChartProps) {
  const points = data?.chartData || [];
  const maxRevenue = Math.max(10_000_000, ...points.map((p) => p.revenue), 1);
  const chartW = 920;
  const chartH = 260;
  const padL = 62;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const coords = points.map((pt, idx) => {
    const x =
      points.length > 1
        ? padL + (idx / (points.length - 1)) * plotW
        : padL + plotW / 2;
    const y = padT + plotH - (pt.revenue / maxRevenue) * plotH;
    return { x, y, pt };
  });

  const linePath =
    coords.length > 0
      ? coords
          .map(
            (c, idx) =>
              `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`
          )
          .join(" ")
      : "";
  const areaPath =
    coords.length > 0
      ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : "";

  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const monthOptions =
    data?.monthOptions || (activeMonth ? [activeMonth] : []);

  return (
    <div className="bg-white rounded-[14px] border border-[#E0E0E0] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-xl font-bold text-[#202224]">
            Biểu đồ doanh thu
          </h2>
          {data && (
            <p className="text-xs font-semibold text-[#606060] mt-1">
              Doanh thu thực tế trong tháng:{" "}
              <span className="text-[#4880FF]">
                {formatCurrencyVND(data.kpis.monthRevenue)}
              </span>
            </p>
          )}
        </div>

        <select
          aria-label="Chọn tháng xem doanh thu"
          value={activeMonth}
          onChange={(e) => {
            const val = e.target.value;
            if (val !== activeMonth) onSelectMonth(val);
          }}
          className="h-10 px-3.5 rounded-lg border border-[#D5D5D5] bg-[#FCFDFD] text-sm font-semibold text-[#202224] focus:outline-none focus:border-[#4880FF]"
        >
          {monthOptions.map((m) => (
            <option key={m} value={m}>
              {formatMonthDisplay(m)}
            </option>
          ))}
        </select>
      </div>

      {loading && !data ? (
        <div className="h-[306px] flex items-center justify-center text-sm text-[#667479]">
          Đang tải biểu đồ doanh thu...
        </div>
      ) : (
        <div className="relative w-full overflow-x-auto">
          <div className="min-h-[36px] mb-2 flex items-center">
            {hovered ? (
              <div className="inline-flex flex-wrap items-center gap-3 px-3.5 py-1.5 rounded-lg bg-[#4880FF] text-white text-xs font-bold shadow-sm">
                <span>Ngày {hovered.pt.label}</span>
                <span>•</span>
                <span>
                  Doanh thu: {formatCurrencyVND(hovered.pt.revenue)} (
                  {hovered.pt.orderCount} đơn)
                </span>
              </div>
            ) : (
              <span className="text-xs text-[#667479]">
                Di chuột vào các điểm trên biểu đồ để xem doanh thu chi tiết
                theo ngày.
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[640px] h-[270px] select-none"
            onMouseLeave={() => onHoverIdx(null)}
          >
            <defs>
              <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4379EE" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#4379EE" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((ratio) => {
              const yVal = padT + plotH - ratio * plotH;
              const labelVal = Math.round((maxRevenue * ratio) / 1_000_000);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={yVal}
                    x2={chartW - padR}
                    y2={yVal}
                    stroke="#EAEAEA"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padL - 10}
                    y={yVal + 4}
                    textAnchor="end"
                    fill="#667479"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {labelVal === 0 ? "0đ" : `${labelVal}tr`}
                  </text>
                </g>
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#revenueAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#4379EE"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {hovered && (
              <line
                x1={hovered.x}
                y1={padT}
                x2={hovered.x}
                y2={padT + plotH}
                stroke="#4880FF"
                strokeDasharray="3 3"
                strokeOpacity="0.6"
              />
            )}

            {coords.map((c, idx) => {
              const isHovered = hoveredIdx === idx;
              const showXTick =
                idx === 0 || idx === coords.length - 1 || idx % 5 === 0;
              return (
                <g key={c.pt.day}>
                  {showXTick && (
                    <text
                      x={c.x}
                      y={chartH - 10}
                      textAnchor="middle"
                      fill="#667479"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {c.pt.label}
                    </text>
                  )}

                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isHovered ? 6 : 3.5}
                    fill={isHovered ? "#FFFFFF" : "#4379EE"}
                    stroke="#4379EE"
                    strokeWidth={isHovered ? 3 : 1.5}
                  />

                  <rect
                    x={c.x - plotW / Math.max(points.length, 1) / 2}
                    y={padT}
                    width={plotW / Math.max(points.length, 1)}
                    height={plotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => onHoverIdx(idx)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
