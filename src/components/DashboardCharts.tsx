/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { formatMoney } from "../utils/currency";

function formatCompactAxis(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}K`;
  return `${sign}${Math.round(abs)}`;
}

/* =====================================================================
   1. Mini Inline Sparkline (for KPI Cards)
   ===================================================================== */
export function SparklineChart({
  values,
  color = "var(--ink-primary)",
  height = 36,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  if (values.length < 2) return null;
  const width = 120;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);

  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / range) * (height - pad * 2);
    return { x, y };
  });

  const lineD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
  const last = pts[pts.length - 1];
  const gradId = `sp_${color.replace(/[^a-zA-Z0-9]/g, "")}_${values.length}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={lineD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="2.8" fill={color} />
    </svg>
  );
}

/* =====================================================================
   2. Radial Progress Ring (Savings Rate / Health Index)
   ===================================================================== */
export function RadialProgressRing({
  percent,
  size = 56,
  strokeWidth = 6,
  color = "var(--ink-primary)",
  label,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--surface-track)"
          strokeOpacity="0.45"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      {label !== undefined && (
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-ink tabular-nums">
          {label}
        </span>
      )}
    </div>
  );
}

/* =====================================================================
   3. Grouped Income vs Expense Bar Chart (7 Days)
   ===================================================================== */
export interface DailyCashPoint {
  date: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export function GroupedCashflowChart({
  data,
  currency,
  selectedDate,
}: {
  data: DailyCashPoint[];
  currency: string;
  selectedDate?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)));
  const niceMax = maxVal <= 10 ? 10 : Math.ceil(maxVal / Math.pow(10, Math.floor(Math.log10(maxVal)))) * Math.pow(10, Math.floor(Math.log10(maxVal)));
  const ticks = [niceMax, niceMax / 2, 0];

  const activePoint = hovered !== null ? data[hovered] : null;

  return (
    <div className="space-y-4">
      {/* Legend + Dynamic Hover Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-4 text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-positive" />
            Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-ink" />
            Expense
          </span>
        </div>
        {activePoint ? (
          <div className="text-ink font-medium tabular-nums">
            {activePoint.label}:{" "}
            <span className="text-positive">+{formatMoney(activePoint.income, currency)}</span>
            <span className="mx-1.5 text-ink-muted">·</span>
            <span className="text-negative">-{formatMoney(activePoint.expense, currency)}</span>
          </div>
        ) : (
          <span className="text-ink-muted text-[11.5px]">Hover or tap bars for daily details</span>
        )}
      </div>

      {/* Chart Area */}
      <div className="flex gap-2.5 sm:gap-3 items-stretch h-[180px] sm:h-[210px]">
        {/* Y-Axis Labels */}
        <div className="flex flex-col justify-between text-right text-[10.5px] text-ink-muted tabular-nums pb-6 shrink-0 min-w-[34px]">
          {ticks.map((t, i) => (
            <span key={i}>{formatCompactAxis(t)}</span>
          ))}
        </div>

        {/* Grid + Bars */}
        <div className="relative flex-1 min-w-0 flex flex-col">
          <div className="relative flex-1">
            {/* Horizontal Dashed Gridlines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
              {ticks.map((_, i) => (
                <div
                  key={i}
                  className={`w-full border-t ${i === ticks.length - 1 ? "border-divider" : "border-dashed border-divider"}`}
                />
              ))}
            </div>

            {/* Grouped Bar Columns */}
            <div className="relative z-10 h-full grid grid-cols-7 gap-1 sm:gap-2.5 items-end px-0.5">
              {data.map((d, idx) => {
                const incH = d.income > 0 ? Math.max(4, (d.income / niceMax) * 100) : 0;
                const expH = d.expense > 0 ? Math.max(4, (d.expense / niceMax) * 100) : 0;
                const isSelected = d.date === selectedDate || hovered === idx;

                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setHovered(idx)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => setHovered(hovered === idx ? null : idx)}
                    aria-label={`${d.label}: Income ${formatMoney(d.income, currency)}, Expense ${formatMoney(d.expense, currency)}`}
                    className="h-full flex items-end justify-center gap-0.5 sm:gap-1.5 group cursor-pointer focus:outline-none min-w-0"
                  >
                    <div className="w-full max-w-[14px] sm:max-w-[16px] h-full flex items-end">
                      <div
                        style={{ height: `${incH}%` }}
                        className={`w-full rounded-t-[6px] transition-all duration-300 ${
                          d.income === 0 ? "bg-track/25 h-[2px]" : "bg-positive"
                        } ${isSelected ? "opacity-100" : "opacity-85 group-hover:opacity-100"}`}
                      />
                    </div>
                    <div className="w-full max-w-[14px] sm:max-w-[16px] h-full flex items-end">
                      <div
                        style={{ height: `${expH}%` }}
                        className={`w-full rounded-t-[6px] transition-all duration-300 ${
                          d.expense === 0 ? "bg-track/25 h-[2px]" : "bg-ink"
                        } ${isSelected ? "opacity-100" : "opacity-85 group-hover:opacity-100"}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* X-Axis Labels */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2.5 pt-2 h-6">
            {data.map((d, idx) => {
              const isSelected = d.date === selectedDate || hovered === idx;
              return (
                <span
                  key={d.date}
                  className={`text-center text-[11px] truncate tabular-nums ${
                    isSelected ? "font-semibold text-ink" : "text-ink-secondary"
                  }`}
                >
                  {d.label.slice(0, 3)}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   4. Smooth Area Line Chart (Net Worth Trend)
   ===================================================================== */
export interface SeriesPoint {
  label: string;
  val: number;
}

export function SmoothAreaChart({
  data,
  currency,
  strokeColor = "var(--ink-primary)",
}: {
  data: SeriesPoint[];
  currency: string;
  strokeColor?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 560;
  const height = 186;
  const padX = 24;
  const padTop = 18;
  const padBottom = 16;

  const vals = data.map((d) => d.val);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const spread = Math.max(1, rawMax - rawMin);
  const minVal = rawMin >= 0 ? Math.max(0, rawMin - spread * 0.2) : rawMin - spread * 0.15;
  const maxVal = rawMax + spread * 0.15;
  const range = Math.max(1, maxVal - minVal);

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (i / (data.length - 1)) * (width - padX * 2);
    const y = padTop + (1 - (d.val - minVal) / range) * (height - padTop - padBottom);
    return { x, y, ...d };
  });

  // Smooth cubic bezier curve path
  let linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cx = (prev.x + curr.x) / 2;
    linePath += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padBottom).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padBottom).toFixed(1)} Z`
      : "";

  const activePt = hovered !== null ? points[hovered] : points[points.length - 1];
  const gridTicks = [maxVal, (maxVal + minVal) / 2, minVal];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="text-ink-secondary">Historical net worth snapshots</span>
        {activePt && (
          <span className="font-semibold text-ink tabular-nums">
            {activePt.label}: {formatMoney(activePt.val, currency)}
          </span>
        )}
      </div>

      <div className="flex gap-2.5 sm:gap-3 items-stretch">
        <div className="flex flex-col justify-between text-right text-[10.5px] text-ink-muted tabular-nums py-2 pb-6 shrink-0 min-w-[38px]">
          {gridTicks.map((t, i) => (
            <span key={i}>{formatCompactAxis(t)}</span>
          ))}
        </div>

        <div className="flex-1 min-w-0">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[180px] sm:h-[205px] overflow-visible">
            <defs>
              <linearGradient id="nwAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.24" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[padTop, (padTop + (height - padBottom)) / 2, height - padBottom].map((y, i) => (
              <line
                key={i}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="var(--surface-divider)"
                strokeWidth="1"
                strokeDasharray={i === 2 ? undefined : "4 4"}
              />
            ))}

            {areaPath && <path d={areaPath} fill="url(#nwAreaGrad)" />}
            {points.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Hover vertical guide */}
            {hovered !== null && points[hovered] && (
              <line
                x1={points[hovered].x}
                x2={points[hovered].x}
                y1={padTop}
                y2={height - padBottom}
                stroke={strokeColor}
                strokeOpacity="0.25"
                strokeDasharray="3 3"
              />
            )}

            {/* Interactive dots */}
            {points.map((p, idx) => {
              const isAct = hovered === idx || (hovered === null && idx === points.length - 1);
              return (
                <g
                  key={idx}
                  onMouseEnter={() => setHovered(idx)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => setHovered(hovered === idx ? null : idx)}
                  className="cursor-pointer"
                >
                  <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isAct ? 5.5 : 3.5}
                    fill={isAct ? strokeColor : "var(--surface-card)"}
                    stroke={strokeColor}
                    strokeWidth="2"
                    className="transition-all duration-150"
                  />
                </g>
              );
            })}
          </svg>

          <div className="flex justify-between px-2 text-[10.5px] text-ink-secondary tabular-nums">
            {data.map((d, i) => (
              <span
                key={i}
                className={`truncate max-w-[60px] text-center ${
                  hovered === i ? "font-semibold text-ink" : ""
                }`}
              >
                {d.label.split(" ")[0]}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   5. Business Revenue vs Profit Combo Chart
   ===================================================================== */
export interface BizMonthPoint {
  date: string;
  label: string;
  revenue: number;
  profit: number;
}

export function RevenueProfitComboChart({
  data,
  currency,
}: {
  data: BizMonthPoint[];
  currency: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.revenue, d.profit, 0)));
  const niceMax =
    maxVal <= 10
      ? 10
      : Math.ceil(maxVal / Math.pow(10, Math.floor(Math.log10(maxVal)))) *
        Math.pow(10, Math.floor(Math.log10(maxVal)));
  const ticks = [niceMax, niceMax / 2, 0];
  const activePoint = hovered !== null ? data[hovered] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-4 text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-ink" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-positive" />
            Profit
          </span>
        </div>
        {activePoint ? (
          <div className="text-ink font-medium tabular-nums">
            {activePoint.date}: Rev {formatMoney(activePoint.revenue, currency)} ·{" "}
            <span className={activePoint.profit >= 0 ? "text-positive" : "text-negative"}>
              Profit {formatMoney(activePoint.profit, currency)}
            </span>
          </div>
        ) : (
          <span className="text-ink-muted text-[11.5px]">Monthly combined performance</span>
        )}
      </div>

      <div className="flex gap-2.5 sm:gap-3 items-stretch h-[180px] sm:h-[210px]">
        <div className="flex flex-col justify-between text-right text-[10.5px] text-ink-muted tabular-nums pb-6 shrink-0 min-w-[34px]">
          {ticks.map((t, i) => (
            <span key={i}>{formatCompactAxis(t)}</span>
          ))}
        </div>

        <div className="relative flex-1 min-w-0 flex flex-col">
          <div className="relative flex-1">
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
              {ticks.map((_, i) => (
                <div
                  key={i}
                  className={`w-full border-t ${i === ticks.length - 1 ? "border-divider" : "border-dashed border-divider"}`}
                />
              ))}
            </div>

            <div
              className="relative z-10 h-full grid gap-1.5 sm:gap-3 items-end px-1"
              style={{ gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))` }}
            >
              {data.map((d, idx) => {
                const revH = d.revenue > 0 ? Math.max(5, (d.revenue / niceMax) * 100) : 0;
                const profH = d.profit > 0 ? Math.max(5, (d.profit / niceMax) * 100) : 0;
                const isAct = hovered === idx;

                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setHovered(idx)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => setHovered(hovered === idx ? null : idx)}
                    className="h-full flex items-end justify-center gap-1 cursor-pointer group focus:outline-none min-w-0"
                  >
                    <div className="w-full max-w-[18px] h-full flex items-end">
                      <div
                        style={{ height: `${revH}%` }}
                        className={`w-full rounded-t-[6px] bg-ink transition-all duration-300 ${
                          isAct ? "opacity-100" : "opacity-85 group-hover:opacity-100"
                        }`}
                      />
                    </div>
                    <div className="w-full max-w-[18px] h-full flex items-end">
                      <div
                        style={{ height: `${profH}%` }}
                        className={`w-full rounded-t-[6px] bg-positive transition-all duration-300 ${
                          isAct ? "opacity-100" : "opacity-85 group-hover:opacity-100"
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="grid gap-1.5 sm:gap-3 pt-2 h-6"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))` }}
          >
            {data.map((d, idx) => (
              <span
                key={d.date}
                className={`text-center text-[11px] truncate tabular-nums ${
                  hovered === idx ? "font-semibold text-ink" : "text-ink-secondary"
                }`}
              >
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   6. Interactive Asset Allocation Donut Chart
   ===================================================================== */
export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export function AllocationDonutChart({
  slices,
  totalLabel = "Total Assets",
  currency,
  emptyLabel = "No asset data yet",
}: {
  slices: DonutSlice[];
  totalLabel?: string;
  currency: string;
  emptyLabel?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const activeSlices = slices.filter((s) => s.value > 0);
  const total = activeSlices.reduce((sum, s) => sum + s.value, 0);

  const size = 168;
  const strokeWidth = 22;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;

  const activeSlice = activeSlices.find((s) => s.id === hoveredId) || null;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--surface-sage)"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            activeSlices.map((slice) => {
              const frac = slice.value / total;
              const segLen = Math.max(0, frac * circumference - (activeSlices.length > 1 ? 2.5 : 0));
              const offset = cumulativeOffset;
              cumulativeOffset += frac * circumference;
              const isHovered = hoveredId === slice.id;

              return (
                <circle
                  key={slice.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={`${segLen} ${circumference}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
        </svg>

        {/* Center Summary */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pointer-events-none">
          <span className="text-[11px] font-medium text-ink-secondary truncate max-w-full">
            {activeSlice ? activeSlice.label : totalLabel}
          </span>
          <span className="os-kpi text-[16px] sm:text-[17px] text-ink mt-0.5 tabular-nums truncate max-w-full">
            {total > 0
              ? formatMoney(activeSlice ? activeSlice.value : total, currency)
              : emptyLabel}
          </span>
          {activeSlice && total > 0 && (
            <span className="text-[10.5px] font-semibold text-ink-muted tabular-nums mt-0.5">
              {Math.round((activeSlice.value / total) * 100)}%
            </span>
          )}
        </div>
      </div>

      {/* Legend Rows */}
      <div className="w-full space-y-2">
        {slices.map((slice) => {
          const pct = total > 0 ? Math.round((Math.max(0, slice.value) / total) * 100) : 0;
          const isAct = hoveredId === slice.id;

          return (
            <button
              key={slice.id}
              type="button"
              onMouseEnter={() => setHoveredId(slice.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setHoveredId(isAct ? null : slice.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 rounded-xl text-[12.5px] transition-colors cursor-pointer ${
                isAct ? "bg-sage-soft" : "hover:bg-sage-soft/60"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-ink-secondary font-medium truncate">{slice.label}</span>
              </span>
              <span className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="text-[11px] text-ink-muted">{pct}%</span>
                <span className="font-semibold text-ink">
                  {formatMoney(Math.max(0, slice.value), currency)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* =====================================================================
   7. Horizontal Bar Breakdown (Top Expense Categories)
   ===================================================================== */
export interface BreakdownItem {
  label: string;
  value: number;
  pct: number;
  color?: string;
}

export function HorizontalBarBreakdown({
  items,
  currency,
}: {
  items: BreakdownItem[];
  currency: string;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const widthPct = Math.max(4, (item.value / maxVal) * 100);
        return (
          <div key={`${item.label}_${idx}`} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="font-medium text-ink truncate">{item.label}</span>
              <span className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="text-[11px] text-ink-muted">{item.pct}%</span>
                <span className="font-semibold text-ink">{formatMoney(item.value, currency)}</span>
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-sage-soft overflow-hidden">
              <div
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: item.color || (idx === 0 ? "var(--ink-primary)" : "var(--ink-secondary)"),
                  opacity: idx === 0 ? 1 : Math.max(0.45, 0.9 - idx * 0.12),
                }}
                className="h-full rounded-full transition-all duration-500 ease-out"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
