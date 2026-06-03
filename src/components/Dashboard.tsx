/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Heart, 
  Building, 
  Cpu, 
  Compass, 
  ArrowUpRight, 
  ArrowDownRight,
  Sparkles,
  Percent,
  CalendarDays,
  Target,
  ChevronRight,
  BookOpen,
  Dumbbell,
  CheckCircle2
} from "lucide-react";
import { motion } from "motion/react";
import { FinancialTransaction, AssetLiabilityEntry, LifeLog, BusinessLog, AIDecisionLog } from "../types";
import { useCurrency } from "../context/CurrencyContext";
import { formatMoney } from "../utils/currency";

interface DashboardProps {
  financialStats: {
    cashAndBanks: number;
    investments: number;
    receivables: number;
    liabilities: number;
    netWorth: number;
    savingsRate: number;
    remainingBudget: number;
  };
  lifeStats: {
    avgStudy: number;
    productivity: number;
    disciplineSummary: string;
    consistencyScore: number;
    overallLifeScore: number;
  };
  businessStats: {
    revenue: number;
    profit: number;
    burnRate: number;
    runway: number;
    customers: number;
    kpis: string;
  };
  transactions: FinancialTransaction[];
  netWorthEntries: AssetLiabilityEntry[];
  lifeLogs: LifeLog[];
  businessLogs: BusinessLog[];
  aiDecisions: AIDecisionLog[];
  onNavigate: (tab: string) => void;
}

export default function Dashboard({ 
  financialStats, 
  lifeStats, 
  businessStats, 
  transactions,
  netWorthEntries,
  lifeLogs,
  businessLogs,
  aiDecisions,
  onNavigate 
}: DashboardProps) {
  const { primaryCurrency } = useCurrency();
  const [activeChartTab, setActiveChartTab] = useState<"cashflow" | "assets" | "discipline">("cashflow");
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number; y: number; label: string; val: string } | null>(null);

  // Dynamic system diagnostics rules
  const getFinancialHealthClass = () => {
    if (financialStats.netWorth > 100000) {
      return { label: "Elite Sovereign", color: "text-emerald-700 border-emerald-200/60 bg-emerald-50/50" };
    }
    if (financialStats.netWorth > 25000) {
      return { label: "Accelerated Scale", color: "text-blue-700 border-blue-200/60 bg-blue-50/50" };
    }
    return { label: "Foundational Compounding", color: "text-neutral-700 border-neutral-200 bg-neutral-50" };
  };

  const statusType = getFinancialHealthClass();

  // Helper: Aggregate last 7 days for Stripe-like Cash Flow line chart
  const getDailyCashData = () => {
    const rawMap: Record<string, { income: number; expense: number }> = {};
    const daysLabel: string[] = [];
    
    // Generate last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const str = d.toISOString().split("T")[0];
      rawMap[str] = { income: 0, expense: 0 };
      
      const parts = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      daysLabel.push(parts);
    }

    // Accumulate actual database values
    transactions.forEach(t => {
      if (t.date && rawMap[t.date] !== undefined) {
        if (t.type === "income") {
          rawMap[t.date].income += t.amount;
        } else {
          rawMap[t.date].expense += t.amount;
        }
      }
    });

    const incomePoints = Object.keys(rawMap).map((k) => rawMap[k].income);
    const expensePoints = Object.keys(rawMap).map((k) => rawMap[k].expense);
    const dates = Object.keys(rawMap);

    return { incomePoints, expensePoints, dates, daysLabel };
  };

  // Helper: Create safe SVG line paths using dynamic bounds
  const renderLinePathSvg = (data: number[]) => {
    const height = 140;
    const width = 500;
    const maxVal = Math.max(...data, 100);
    const padding = 20;

    const points = data.map((val, idx) => {
      const x = (idx / (data.length - 1)) * (width - padding * 2) + padding;
      const y = height - ((val / maxVal) * (height - padding * 2) + padding);
      return { x, y };
    });

    if (points.length === 0) return "";
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      // Smooth bezier curves
      const cpX1 = points[i - 1].x + (points[i].x - points[i - 1].x) / 2;
      const cpY1 = points[i - 1].y;
      const cpX2 = points[i - 1].x + (points[i].x - points[i - 1].x) / 2;
      const cpY2 = points[i].y;
      path += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${points[i].x} ${points[i].y}`;
    }
    return { path, points, maxVal };
  };

  const cashData = getDailyCashData();
  const incomeLineSvg = renderLinePathSvg(cashData.incomePoints);
  const expenseLineSvg = renderLinePathSvg(cashData.expensePoints);

  // Fetch Net Worth series
  const getNetWorthSeries = () => {
    const sorted = [...netWorthEntries]
      .filter(entry => entry.date)
      .slice(0, 6)
      .reverse();

    // Fallback data if none
    if (sorted.length === 0) {
      return [
        { label: "Jan", val: 5000 },
        { label: "Feb", val: 7500 },
        { label: "Mar", val: 12000 },
        { label: "Apr", val: 18500 },
        { label: "May", val: 24000 },
        { label: "Jun", val: financialStats.netWorth || 32000 }
      ];
    }

    return sorted.map(s => {
      const d = new Date(s.date);
      return {
        label: d.toLocaleDateString(undefined, { month: "short" }),
        val: s.netWorth
      };
    });
  };

  const nwSeries = getNetWorthSeries();
  const nwLineSvg = renderLinePathSvg(nwSeries.map(n => n.val));

  // Life OS logs - github contribution grid
  const recent30DaysLogs = () => {
    const list: { date: string; lifeScore: number; active: boolean }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().split("T")[0];
      
      const matchingLog = lifeLogs.find(l => l.date === dayStr);
      list.push({
        date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        lifeScore: matchingLog ? matchingLog.lifeScore : 0,
        active: !!matchingLog
      });
    }
    return list;
  };

  const disciplineBlocks = recent30DaysLogs();

  // Pie chart replacement values: Asset categorizations (Apple Rings style percentages)
  const getAssetPieRatio = () => {
    const net = financialStats.netWorth || 1000;
    const cashPercent = Math.min(100, Math.round((financialStats.cashAndBanks / net) * 100));
    const investPercent = Math.min(100, Math.round((financialStats.investments / net) * 100));
    const liabPercent = Math.min(100, Math.round((financialStats.liabilities / net) * 100));
    return { cashPercent, investPercent, liabPercent };
  };

  const ratio = getAssetPieRatio();

  return (
    <div id="mission-control-deck" className="space-y-8 text-neutral-800 font-sans text-left animate-fade-in">
      
      {/* Top Header - Apple Premium Bar Layout */}
      <div className="bg-white border border-neutral-200/60 rounded-[32px] p-6 md:p-8 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)] transition-all">
        {/* Subtle decorative mesh */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-radial from-neutral-100/50 via-transparent to-transparent rounded-full pointer-events-none blur-3xl opacity-60" />
        
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-12 h-12 rounded-2xl bg-neutral-50 border border-neutral-150 flex items-center justify-center text-neutral-800 shadow-sm leading-none">
            <Target size={22} className="text-neutral-700" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900 font-sans">Mission Control</h1>
            <p className="text-[10px] text-neutral-400 font-mono tracking-widest uppercase mt-0.5">CORE TELEMETRY DECK</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 relative z-10">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">Sovereign Tier:</span>
            <span className={`text-[11px] font-sans font-bold py-1.5 px-4 rounded-xl border uppercase tracking-wider ${statusType.color}`}>
              {statusType.label}
            </span>
          </div>
          <span className="text-[11px] font-mono text-neutral-400 bg-neutral-100/70 border border-neutral-200/50 py-1.5 px-3 rounded-xl font-medium shadow-sm">
            UTC {new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </span>
        </div>
      </div>

      {/* Primary KPI Grid - High contrast bento cards styled in physical sleek cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        
        {/* Card 1: Aggregate Net Worth */}
        <div className="bg-white border border-neutral-200/60 rounded-[28px] p-6 flex flex-col justify-between h-48 shadow-[0_12px_40px_rgb(0,0,0,0.012)] hover:border-neutral-350 hover:shadow-[0_16px_48px_rgb(0,0,0,0.018)] transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-450 uppercase tracking-widest font-sans">NET WORTH OVERALL</span>
            <div className="w-7 h-7 rounded-lg bg-neutral-50 border border-neutral-150 flex items-center justify-center text-neutral-500 group-hover:text-neutral-800 transition-colors">
              <DollarSign size={13} />
            </div>
          </div>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-neutral-900 tracking-tight font-sans block">
              {formatMoney(financialStats.netWorth, primaryCurrency)}
            </span>
            <span className="text-[10.5px] font-sans text-neutral-400 block mt-1">
              Long-term Liability: <strong className="text-neutral-500 font-semibold">{formatMoney(financialStats.liabilities, primaryCurrency)}</strong>
            </span>
          </div>
          <button 
            onClick={() => onNavigate("networth")}
            className="text-[11px] font-bold text-neutral-450 hover:text-neutral-850 flex items-center gap-1 cursor-pointer transition-colors pt-2 border-t border-neutral-100"
          >
            <span>Balance Bookings</span>
            <ArrowUpRight size={13} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>

        {/* Card 2: Savings Rate (Apple Activity Ring style widget) */}
        <div className="bg-white border border-neutral-200/60 rounded-[28px] p-6 flex flex-col justify-between h-48 shadow-[0_12px_40px_rgb(0,0,0,0.012)] hover:border-neutral-350 hover:shadow-[0_16px_48px_rgb(0,0,0,0.018)] transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-450 uppercase tracking-widest font-sans">COVETED SAVINGS</span>
            <div className="w-7 h-7 rounded-lg bg-neutral-50 border border-neutral-150 flex items-center justify-center text-neutral-500 group-hover:text-neutral-800 transition-colors">
              <Percent size={12} />
            </div>
          </div>
          <div className="my-1.5 flex items-center justify-between gap-4">
            <div>
              <span className="text-3xl font-extrabold text-neutral-900 tracking-tight block">
                {financialStats.savingsRate}%
              </span>
              <span className="text-[10.5px] font-sans text-neutral-400 block mt-1">
                Reserve Bank: <strong className="text-neutral-505 font-semibold">{formatMoney(financialStats.cashAndBanks, primaryCurrency)}</strong>
              </span>
            </div>
            
            {/* Apple Activity mini-ring */}
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="32" cy="32" r="26" stroke="#f3f4f6" strokeWidth="4" fill="transparent" />
                <circle 
                  cx="32" cy="32" r="26" 
                  stroke="#10b981" strokeWidth="4.5" fill="transparent" 
                  strokeDasharray={`${2 * Math.PI * 26}`}
                  strokeDashoffset={`${2 * Math.PI * 26 * (1 - financialStats.savingsRate / 100)}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute text-[10px] font-bold font-mono text-emerald-600">{financialStats.savingsRate}%</div>
            </div>
          </div>
          <button 
            onClick={() => onNavigate("ledger")}
            className="text-[11px] font-bold text-neutral-450 hover:text-neutral-850 flex items-center gap-1 cursor-pointer transition-colors pt-2 border-t border-neutral-100"
          >
            <span>Transaction Slate</span>
            <ArrowUpRight size={13} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>

        {/* Card 3: Compounded Life Score */}
        <div className="bg-white border border-neutral-200/60 rounded-[28px] p-6 flex flex-col justify-between h-48 shadow-[0_12px_40px_rgb(0,0,0,0.012)] hover:border-neutral-350 hover:shadow-[0_16px_48px_rgb(0,0,0,0.018)] transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-450 uppercase tracking-widest font-sans">DIscipline COMPOUND</span>
            <div className="w-7 h-7 rounded-lg bg-neutral-50 border border-neutral-150 flex items-center justify-center text-neutral-500 group-hover:text-neutral-800 transition-colors">
              <Heart size={12} className="text-red-500/80" />
            </div>
          </div>
          <div className="my-1.5 flex items-center justify-between gap-4">
            <div>
              <span className="text-3xl font-extrabold text-neutral-900 tracking-tight block">
                {lifeStats.overallLifeScore}/100
              </span>
              <span className="text-[10.5px] font-sans text-neutral-400 block mt-1">
                Study Velocity: <strong className="text-emerald-600 font-semibold">{lifeStats.avgStudy} hrs/d</strong>
              </span>
            </div>
            
            {/* Apple Activity mini-ring to visual-sync */}
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="32" cy="32" r="26" stroke="#f3f4f6" strokeWidth="4" fill="transparent" />
                <circle 
                  cx="32" cy="32" r="26" 
                  stroke="#3b82f6" strokeWidth="4.5" fill="transparent" 
                  strokeDasharray={`${2 * Math.PI * 26}`}
                  strokeDashoffset={`${2 * Math.PI * 26 * (1 - lifeStats.overallLifeScore / 100)}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute text-[10px] font-bold font-mono text-blue-600">{lifeStats.overallLifeScore}</div>
            </div>
          </div>
          <button 
            onClick={() => onNavigate("lifeos")}
            className="text-[11px] font-bold text-neutral-450 hover:text-neutral-850 flex items-center gap-1 cursor-pointer transition-colors pt-2 border-t border-neutral-100"
          >
            <span>Daily Ritual Ledger</span>
            <ArrowUpRight size={13} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>

        {/* Card 4: Business OS Runway */}
        <div className="bg-white border border-neutral-200/60 rounded-[28px] p-6 flex flex-col justify-between h-48 shadow-[0_12px_40px_rgb(0,0,0,0.012)] hover:border-neutral-350 hover:shadow-[0_16px_48px_rgb(0,0,0,0.018)] transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-450 uppercase tracking-widest font-sans">STARTUP RUNWAY</span>
            <div className="w-7 h-7 rounded-lg bg-neutral-50 border border-neutral-150 flex items-center justify-center text-neutral-500 group-hover:text-neutral-800 transition-colors">
              <Building size={12} />
            </div>
          </div>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-neutral-900 tracking-tight block">
              {businessStats.runway} Months
            </span>
            <span className="text-[10.5px] font-sans text-neutral-400 block mt-1">
              Monthly Inflow: <strong className="text-neutral-600 font-semibold">{formatMoney(businessStats.revenue, primaryCurrency)}</strong>
            </span>
          </div>
          <button 
            onClick={() => onNavigate("businessos")}
            className="text-[11px] font-bold text-neutral-450 hover:text-neutral-850 flex items-center gap-1 cursor-pointer transition-colors pt-2 border-t border-neutral-100"
          >
            <span>Founder Board</span>
            <ArrowUpRight size={13} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>

      {/* Main Interactive Charts Hub - Styled in modern Apple/Stripe Dashboard Format */}
      <div className="bg-white border border-neutral-200/60 rounded-[32px] p-6 md:p-8 shadow-[0_15px_45px_rgb(0,0,0,0.015)] text-left">
        {/* Toggle Navigator */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-extrabold text-neutral-900 font-sans uppercase tracking-wider">System Analytics Console</h2>
            <p className="text-xs text-neutral-400 mt-0.5">Real-time vector streams parsed in structured visual arrays.</p>
          </div>

          <div className="flex bg-neutral-100/80 p-1 rounded-2xl border border-neutral-200/30 self-start sm:self-auto gap-1">
            <button
              onClick={() => { setActiveChartTab("cashflow"); setHoveredPoint(null); }}
              className={`py-2 px-4 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                activeChartTab === "cashflow"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Cashflow Index
            </button>
            <button
              onClick={() => { setActiveChartTab("assets"); setHoveredPoint(null); }}
              className={`py-2 px-4 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                activeChartTab === "assets"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Net Worth History
            </button>
            <button
              onClick={() => { setActiveChartTab("discipline"); setHoveredPoint(null); }}
              className={`py-2 px-4 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                activeChartTab === "discipline"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              Habit Consistency Log
            </button>
          </div>
        </div>

        {/* Dynamic Chart Windows */}
        <div className="pt-6 relative">
          
          {/* TAB 1: Stripe Style Bezier Cash Flow Trend */}
          {activeChartTab === "cashflow" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-neutral-500 font-medium">Inflows (Income)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                    <span className="text-neutral-500 font-medium">Outflows (Expenses)</span>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-neutral-400 uppercase">Interactive Timeline (7 Days)</span>
              </div>

              {/* Precise SVG Canvas */}
              <div className="relative w-full h-48 bg-neutral-50/50 border border-neutral-100 rounded-2xl p-4 flex items-center justify-center overflow-visible">
                {hoveredPoint && (
                  <div 
                    style={{ left: `${hoveredPoint.x}px`, top: `${hoveredPoint.y - 38}px` }} 
                    className="absolute bg-neutral-900 text-white font-sans text-[10px] py-1 px-2.5 rounded-lg shadow-md -translate-x-1/2 pointer-events-none transition-all z-20 flex flex-col items-center gap-0.5"
                  >
                    <span>{hoveredPoint.label}</span>
                    <span className="font-bold">{hoveredPoint.val}</span>
                  </div>
                )}

                <svg viewBox="0 0 500 140" className="w-full h-full overflow-visible">
                  {/* Grid Lines */}
                  <line x1="20" y1="20" x2="480" y2="20" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="70" x2="480" y2="70" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="120" x2="480" y2="120" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3,3" />

                  {/* Income Filled Gradient Area */}
                  {incomeLineSvg && incomeLineSvg.points && (
                    <path
                      d={`${incomeLineSvg.path} L ${incomeLineSvg.points[incomeLineSvg.points.length - 1].x} 120 L ${incomeLineSvg.points[0].x} 120 Z`}
                      fill="url(#incomeGradient)"
                      opacity="0.08"
                    />
                  )}

                  {/* Expense Filled Gradient Area */}
                  {expenseLineSvg && expenseLineSvg.points && (
                    <path
                      d={`${expenseLineSvg.path} L ${expenseLineSvg.points[expenseLineSvg.points.length - 1].x} 120 L ${expenseLineSvg.points[0].x} 120 Z`}
                      fill="url(#expenseGradient)"
                      opacity="0.05"
                    />
                  )}

                  {/* SVG Gradients definitions */}
                  <defs>
                    <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ef4444" />
                      <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Inflow Pathway */}
                  {incomeLineSvg && (
                    <path
                      d={incomeLineSvg.path}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Outflow Pathway */}
                  {expenseLineSvg && (
                    <path
                      d={expenseLineSvg.path}
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Interactive Nodes */}
                  {incomeLineSvg && incomeLineSvg.points && incomeLineSvg.points.map((p, idx) => (
                    <circle
                      key={`inc-node-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      className="fill-white stroke-emerald-500 stroke-2 cursor-pointer hover:r-6 hover:fill-emerald-500 transition-all"
                      onClick={(e) => {
                        const bounds = e.currentTarget.parentElement?.getBoundingClientRect();
                        if (bounds) {
                          setHoveredPoint({
                            x: (p.x / 500) * bounds.width,
                            y: (p.y / 140) * bounds.height,
                            label: `Income Logged on ${cashData.daysLabel[idx]}`,
                            val: formatMoney(cashData.incomePoints[idx], primaryCurrency)
                          });
                        }
                      }}
                    />
                  ))}

                  {expenseLineSvg && expenseLineSvg.points && expenseLineSvg.points.map((p, idx) => (
                    <circle
                      key={`exp-node-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      className="fill-white stroke-red-400 stroke-2 cursor-pointer hover:r-6 hover:fill-red-400 transition-all"
                      onClick={(e) => {
                        const bounds = e.currentTarget.parentElement?.getBoundingClientRect();
                        if (bounds) {
                          setHoveredPoint({
                            x: (p.x / 500) * bounds.width,
                            y: (p.y / 140) * bounds.height,
                            label: `Expense Logged on ${cashData.daysLabel[idx]}`,
                            val: formatMoney(cashData.expensePoints[idx], primaryCurrency)
                          });
                        }
                      }}
                    />
                  ))}
                </svg>
              </div>

              <div className="flex justify-between items-center px-4 font-mono text-[9px] text-neutral-400">
                <span>{cashData.daysLabel[0]}</span>
                <span>{cashData.daysLabel[2]}</span>
                <span>{cashData.daysLabel[4]}</span>
                <span>{cashData.daysLabel[6]}</span>
              </div>
            </div>
          )}

          {/* TAB 2: Asset Multi-Series Timeline */}
          {activeChartTab === "assets" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-neutral-500 block">Rolling Compounding Curve</span>
                </div>
                <span className="text-[10px] font-mono text-neutral-400 uppercase">Chronological Intervals (Last 6 Months)</span>
              </div>

              {/* Area SVG Line Graph */}
              <div className="relative w-full h-48 bg-neutral-50/50 border border-neutral-100 rounded-2xl p-4 flex items-center justify-center overflow-visible">
                {hoveredPoint && (
                  <div 
                    style={{ left: `${hoveredPoint.x}px`, top: `${hoveredPoint.y - 38}px` }} 
                    className="absolute bg-neutral-900 text-white font-sans text-[10px] py-1 px-2.5 rounded-lg shadow-md -translate-x-1/2 pointer-events-none transition-all z-20 flex flex-col items-center gap-0.5"
                  >
                    <span>{hoveredPoint.label}</span>
                    <span className="font-bold">{hoveredPoint.val}</span>
                  </div>
                )}

                <svg viewBox="0 0 500 140" className="w-full h-full overflow-visible">
                  {/* Grid Lines */}
                  <line x1="20" y1="20" x2="480" y2="20" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="70" x2="480" y2="70" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="120" x2="480" y2="120" stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3,3" />

                  {/* Net Worth Gradient fill Area */}
                  {nwLineSvg && nwLineSvg.points && (
                    <path
                      d={`${nwLineSvg.path} L ${nwLineSvg.points[nwLineSvg.points.length - 1].x} 120 L ${nwLineSvg.points[0].x} 120 Z`}
                      fill="url(#nwGradient)"
                      opacity="0.08"
                    />
                  )}

                  <defs>
                    <linearGradient id="nwGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Net Worth Curved Line */}
                  {nwLineSvg && (
                    <path
                      d={nwLineSvg.path}
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Interactive Nodes */}
                  {nwLineSvg && nwLineSvg.points && nwLineSvg.points.map((p, idx) => (
                    <circle
                      key={`nw-node-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="4.5"
                      className="fill-white stroke-blue-500 stroke-2 cursor-pointer hover:r-6 hover:fill-blue-505 transition-all"
                      onClick={(e) => {
                        const bounds = e.currentTarget.parentElement?.getBoundingClientRect();
                        if (bounds) {
                          setHoveredPoint({
                            x: (p.x / 500) * bounds.width,
                            y: (p.y / 140) * bounds.height,
                            label: `Net Worth logged in ${nwSeries[idx].label}`,
                            val: formatMoney(nwSeries[idx].val, primaryCurrency)
                          });
                        }
                      }}
                    />
                  ))}
                </svg>
              </div>

              <div className="flex justify-between items-center px-4 font-mono text-[9px] text-neutral-400">
                {nwSeries.map((n, i) => (
                  <span key={i}>{n.label}</span>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Github Contribution Heatmap of Habits */}
          {activeChartTab === "discipline" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-neutral-500 block">Daily Discipline Intensity Grid</span>
                  <p className="text-[10px] text-neutral-400 mt-1">Staggered performance matrix highlighting daily Life OS score consistency.</p>
                </div>
                <div className="flex items-center gap-1 text-[9px] font-mono text-neutral-400 self-end">
                  <span>Less</span>
                  <div className="w-2.5 h-2.5 rounded bg-neutral-100 border border-neutral-200/50" />
                  <div className="w-2.5 h-2.5 rounded bg-emerald-100" />
                  <div className="w-2.5 h-2.5 rounded bg-emerald-300" />
                  <div className="w-2.5 h-2.5 rounded bg-emerald-500" />
                  <span>More</span>
                </div>
              </div>

              {/* Grid block wrapper */}
              <div className="p-5 bg-neutral-50/50 border border-neutral-100 rounded-2xl">
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5 justify-items-center">
                  {disciplineBlocks.map((day, idx) => {
                    // Color tier mappings based on score intensity
                    let bg = "bg-neutral-100 hover:border-neutral-300";
                    let text = "text-neutral-500";
                    if (day.lifeScore > 75) {
                      bg = "bg-emerald-500 border border-emerald-600 text-white";
                    } else if (day.lifeScore > 45) {
                      bg = "bg-emerald-300 border border-emerald-400 text-emerald-950";
                    } else if (day.lifeScore > 1) {
                      bg = "bg-emerald-100 border border-emerald-200 text-emerald-800";
                    }

                    return (
                      <div
                        key={idx}
                        className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 select-none relative ${bg}`}
                        title={`${day.date}: ${day.lifeScore}% score`}
                      >
                        <span className="text-[8px] font-mono opacity-60 tracking-tighter uppercase">{day.date.split(" ")[0]}</span>
                        <span className="text-[11px] font-extrabold font-sans mt-0.5 leading-none">{day.lifeScore || "-"}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Primary splitting workspace: Apple Ledger Outlines vs Action Center */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Integrated Operational Overview Logs */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-neutral-200/60 rounded-[32px] p-6 shadow-[0_15px_45px_rgb(0,0,0,0.012)] text-left">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-5">
              <div className="flex items-center gap-2">
                <Compass size={16} className="text-neutral-500" />
                <h2 className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-400">Current Ledger Compounding Map</h2>
              </div>
              <span className="text-[9.5px] font-mono text-neutral-300 border border-neutral-200/50 py-0.5 px-2 rounded-lg">LIVE SHARDS</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm font-sans">
              
              <div className="p-4 bg-neutral-50/50 border border-neutral-200/40 rounded-2xl hover:bg-neutral-50 transition-colors">
                <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">Liquid Assets Pool</span>
                <span className="text-lg font-bold text-neutral-900 tracking-tight mt-1 ml-0.5 block">
                  {formatMoney(financialStats.cashAndBanks, primaryCurrency)}
                </span>
                <p className="text-[10.5px] text-neutral-450 mt-1 lines-clamp-2 leading-relaxed">
                  Sum total consolidated across primary banking accounts, physical wallets, and digital cash interfaces.
                </p>
                {/* Horizontal scale metric loader */}
                <div className="w-full bg-neutral-100 h-1.5 rounded-full mt-3 overflow-hidden">
                  <div style={{ width: `${ratio.cashPercent}%` }} className="bg-emerald-500 h-full rounded-full" />
                </div>
                <span className="text-[9px] text-neutral-400 font-mono mt-1 right-0 block text-right">{ratio.cashPercent}% ratio</span>
              </div>

              <div className="p-4 bg-neutral-50/50 border border-neutral-200/40 rounded-2xl hover:bg-neutral-50 transition-colors">
                <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">Capital Portfolio Group</span>
                <span className="text-lg font-bold text-neutral-900 tracking-tight mt-1 ml-0.5 block">
                  {formatMoney(financialStats.investments, primaryCurrency)}
                </span>
                <p className="text-[10.5px] text-neutral-450 mt-1 lines-clamp-2 leading-relaxed">
                  Allocated wealth across growth holdings, equity indices, digital tokens, and properties.
                </p>
                {/* Horizontal scale metric loader */}
                <div className="w-full bg-neutral-100 h-1.5 rounded-full mt-3 overflow-hidden">
                  <div style={{ width: `${ratio.investPercent}%` }} className="bg-blue-500 h-full rounded-full" />
                </div>
                <span className="text-[9px] text-neutral-400 font-mono mt-1 right-0 block text-right">{ratio.investPercent}% ratio</span>
              </div>

              <div className="p-4 bg-neutral-50/50 border border-neutral-200/40 rounded-2xl hover:bg-neutral-50 transition-colors">
                <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">Discipline Constancy Log</span>
                <span className="text-lg font-bold text-neutral-900 tracking-tight mt-1 ml-0.5 block">
                  {lifeStats.consistencyScore}% performance
                </span>
                <p className="text-[10.5px] text-neutral-450 mt-1 lines-clamp-2 leading-relaxed">
                  Ratio of logging intervals that exceeded the threshold value of 70/100 compound score points.
                </p>
                {/* Horizontal scale metric loader */}
                <div className="w-full bg-neutral-100 h-1.5 rounded-full mt-3 overflow-hidden">
                  <div style={{ width: `${lifeStats.consistencyScore}%` }} className="bg-teal-500 h-full rounded-full" />
                </div>
                <span className="text-[9px] text-neutral-400 font-mono mt-1 right-0 block text-right">Last 30 epochs</span>
              </div>

              <div className="p-4 bg-neutral-50/50 border border-neutral-200/40 rounded-2xl hover:bg-neutral-50 transition-colors">
                <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest">Key Startup Goals</span>
                {businessStats.kpis ? (
                  <p className="text-xs text-neutral-700 italic mt-3 leading-relaxed border-l-2 border-neutral-300 pl-2.5">
                    "{businessStats.kpis}"
                  </p>
                ) : (
                  <p className="text-xs text-neutral-400 mt-3 leading-relaxed">
                    No active startup objectives logged in this cycle layout. Update logs to sync.
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <span className="text-[9px] font-mono text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-0.5 uppercase tracking-wide">
                    MRR Goal Locked
                  </span>
                  <span className="text-[9px] font-mono text-blue-600 bg-blue-50 border border-blue-100 rounded-lg px-2 py-0.5 uppercase tracking-wide">
                    Scale Active
                  </span>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* Right Column: Apple-inspired Smart Intelligence Core Area */}
        <div className="space-y-6">
          <div className="bg-white border border-neutral-200/60 rounded-[32px] p-6 md:p-8 shadow-[0_15px_45px_rgb(0,0,0,0.012)] relative overflow-hidden flex flex-col justify-between h-full min-h-[300px] text-left group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-radial from-neutral-100/40 via-transparent to-transparent rounded-full pointer-events-none blur-2xl" />
            
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-2 border-b border-neutral-100 pb-3 mb-4">
                <Cpu size={16} className="text-neutral-500" />
                <span className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-400">INTELLIGENCE SUITE</span>
              </div>

              <h2 className="text-lg font-bold text-neutral-900 tracking-tight font-sans text-left">AI CFO Intelligence Advisor</h2>
              <p className="text-xs text-neutral-500 leading-relaxed text-left">
                Unlock automated tax diagnostics, transaction expense scrubbing, and high-frequency digital twin asset modeling.
              </p>

              {(() => {
                const latestBriefing = aiDecisions?.find(log => log.type === "cfo_briefing");
                let healthScore: number | null = null;
                if (latestBriefing) {
                  const scoreMatch = latestBriefing.answer.match(/Health Score:\s*(\d+)/i) || 
                                     latestBriefing.answer.match(/Performance Score:\s*(\d+)/i) || 
                                     latestBriefing.answer.match(/Score:\s*(\d+)/i);
                  if (scoreMatch && scoreMatch[1]) healthScore = parseInt(scoreMatch[1]);
                }

                if (latestBriefing) {
                  return (
                    <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-150 relative space-y-2.5 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-wider">Master Health index</span>
                        <span className="text-[9.5px] font-mono text-neutral-400">
                          {new Date(latestBriefing.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl font-extrabold text-emerald-600 font-sans tracking-tight">
                          {healthScore ? `${healthScore}/100` : "Active"}
                        </span>
                        <span className="text-[9px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-1.5 py-0.5 font-bold uppercase tracking-wider">
                          STANDBY BRIEFING
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 leading-relaxed line-clamp-3 italic">
                        "{latestBriefing.answer?.substring(0, 150)}..."
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-2 pt-2 text-xs text-neutral-600">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                      <span>Interactive decision-matrix diagnostics</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                      <span>Autonomous capital reallocation audits</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-505 shrink-0" />
                      <span>Digital twin trajectory testing</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              onClick={() => onNavigate("ai")}
              className="mt-6 w-full bg-[#333333] hover:bg-[#1a1a1a] text-white font-bold py-3 px-4 rounded-xl text-center text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors relative z-10"
            >
              <span>{aiDecisions?.some(log => log.type === "cfo_briefing") ? "Access CFO Core" : "Initialize Advisor"}</span>
              <ChevronRight size={13} className="text-white transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
