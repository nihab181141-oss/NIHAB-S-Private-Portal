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
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp as TrendIcon,
  Circle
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

  // Simple checklist state for Daily Briefing
  const [todoList, setTodoList] = useState([
    { id: 1, text: "Check asset allocation balances", checked: true },
    { id: 2, text: "Log today's study & focus sessions", checked: false },
    { id: 3, text: "Review active startup runway milestones", checked: false },
  ]);

  const toggleTodo = (id: number) => {
    setTodoList(todoList.map(t => t.id === id ? { ...t, checked: !t.checked } : t));
  };

  // Literal health label
  const getFinancialHealthClass = () => {
    if (financialStats.netWorth > 100000) {
      return { label: "High Growth", color: "text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-950/40 bg-emerald-50/50 dark:bg-emerald-950/10" };
    }
    if (financialStats.netWorth > 25000) {
      return { label: "Steady Compounding", color: "text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-950/40 bg-blue-50/50 dark:bg-blue-950/10" };
    }
    return { label: "Standard Tier", color: "text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/30" };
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

    if (points.length === 0) return { path: "", points: [], maxVal: 100 };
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

  // Asset ratios
  const getAssetPieRatio = () => {
    const net = Math.max(1, financialStats.netWorth);
    const cashPercent = Math.min(100, Math.round((Math.max(0, financialStats.cashAndBanks) / net) * 100));
    const investPercent = Math.min(100, Math.round((Math.max(0, financialStats.investments) / net) * 100));
    const liabPercent = Math.min(100, Math.round((Math.max(0, financialStats.liabilities) / net) * 100));
    return { cashPercent, investPercent, liabPercent };
  };

  const ratio = getAssetPieRatio();

  // Combined Activity Timeline Feed
  const getChronologicalActivity = () => {
    const activities: { id: string; type: "transaction" | "life" | "business"; date: string; title: string; subtitle: string; valText?: string; isPositive?: boolean }[] = [];
    
    // Recent transactions
    transactions.slice(0, 3).forEach(t => {
      activities.push({
        id: `t-${t.id}`,
        type: "transaction",
        date: t.date || "",
        title: t.description || "Financial Transaction",
        subtitle: t.category || "Uncategorized",
        valText: `${t.type === "income" ? "+" : "-"}${formatMoney(t.amount, primaryCurrency)}`,
        isPositive: t.type === "income"
      });
    });

    // Recent life logs
    lifeLogs.slice(0, 3).forEach(l => {
      activities.push({
        id: `l-${l.id}`,
        type: "life",
        date: l.date || "",
        title: `Life OS Update: Productivity ${l.productivityScore}%`,
        subtitle: `Study: ${l.studyHours}h • Sleep: ${l.sleepHours}h`,
        valText: `Score ${l.lifeScore}/100`
      });
    });

    // Recent business logs
    businessLogs.slice(0, 3).forEach(b => {
      activities.push({
        id: `b-${b.id}`,
        type: "business",
        date: b.date || "",
        title: `Business OS Log: Runway ${b.runway} mo`,
        subtitle: b.kpis ? `KPIs: ${b.kpis.slice(0, 40)}${b.kpis.length > 40 ? "..." : ""}` : "Operational Metrics review",
        valText: `Profit: ${formatMoney(b.profit, primaryCurrency)}`
      });
    });

    // Sort descending by date
    return activities.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  };

  const combinedActivities = getChronologicalActivity();

  return (
    <div className="space-y-10 max-w-5xl mx-auto px-1 md:px-4 text-neutral-800 dark:text-neutral-200 font-sans text-left animate-fade-in pb-12">
      
      {/* 1. WELCOME SECTION */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-neutral-150/60 dark:border-neutral-850/60">
        <div>
          <div className="flex items-center gap-2 mb-1.5 text-neutral-450 dark:text-neutral-400">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
            <span className="text-xs font-mono tracking-widest uppercase">Personal Sovereign Space</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900 dark:text-white font-sans">
            Hello, Nihab
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-450 mt-1">
            System synchronized. Your portfolio remains compound-ready and active.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${statusType.color}`}>
            <span>Status:</span>
            <span className="font-semibold">{statusType.label}</span>
          </div>
          <div className="text-xs font-mono text-neutral-500 dark:text-neutral-450 bg-white dark:bg-neutral-850 border border-neutral-150 dark:border-neutral-850 py-1.5 px-3 rounded-full shadow-sm">
            UTC {new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}
          </div>
        </div>
      </div>

      {/* 2. DAILY BRIEFING SECTION */}
      <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border-2 border-emerald-200 dark:border-emerald-800/60 rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-400/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm font-sans uppercase tracking-widest">
              <Calendar size={18} />
              <span>Today's System Briefing</span>
            </div>
            
            <div className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed space-y-3">
              <p>
                Your private workspace shows high structural discipline. Financial assets are steady with a <strong className="text-emerald-900 dark:text-emerald-100 font-bold bg-emerald-100 dark:bg-emerald-900/50 px-1.5 rounded">{financialStats.savingsRate}% savings rate</strong> this cycle. You have <strong className="text-emerald-900 dark:text-emerald-100 font-bold bg-emerald-100 dark:bg-emerald-900/50 px-1.5 rounded">{formatMoney(financialStats.remainingBudget, primaryCurrency)}</strong> in discretionary buffer.
              </p>
              <p>
                In your Life OS ledger, the habits average is <strong className="text-emerald-900 dark:text-emerald-100 font-bold bg-emerald-100 dark:bg-emerald-900/50 px-1.5 rounded">{lifeStats.overallLifeScore}/100</strong> with a stable study output of <strong className="text-emerald-900 dark:text-emerald-100 font-bold bg-emerald-100 dark:bg-emerald-900/50 px-1.5 rounded">{lifeStats.avgStudy} hours per day</strong>. Your startup runway remains at <strong className="text-emerald-900 dark:text-emerald-100 font-bold bg-emerald-100 dark:bg-emerald-900/50 px-1.5 rounded">{businessStats.runway} months</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-4 border-t md:border-t-0 md:border-l border-emerald-200 dark:border-emerald-800/80 md:pl-8 pt-4 md:pt-0">
            <span className="text-xs font-mono tracking-wider uppercase text-emerald-600 dark:text-emerald-400 block font-bold">
              DAILY ACTION LEDGER
            </span>
            <div className="space-y-3">
              {todoList.map(todo => (
                <label 
                  key={todo.id} 
                  className="flex items-start gap-3 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer select-none group"
                >
                  <div className="relative flex items-center justify-center mt-0.5 shrink-0">
                    <input 
                      type="checkbox" 
                      checked={todo.checked}
                      onChange={() => toggleTodo(todo.id)}
                      className="peer appearance-none w-5 h-5 border-2 border-emerald-300 dark:border-emerald-600 rounded cursor-pointer checked:bg-emerald-500 checked:border-emerald-500 transition-all" 
                    />
                    <CheckCircle2 size={14} className="absolute text-white opacity-0 peer-checked:opacity-100 pointer-events-none" />
                  </div>
                  <span className={todo.checked ? "line-through text-emerald-600/50 dark:text-emerald-400/50 transition-all" : "font-medium group-hover:text-emerald-800 dark:group-hover:text-emerald-200 transition-colors"}>
                    {todo.text}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. NET WORTH HERO CARD */}
      <div className="bg-sky-50 text-sky-950 dark:bg-sky-950/20 dark:text-sky-50 rounded-3xl p-8 relative overflow-hidden shadow-sm border-2 border-sky-200 dark:border-sky-800/60">
        <div className="absolute top-0 right-0 w-96 h-96 bg-sky-300/20 dark:bg-sky-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2">
            <span className="text-[11px] font-bold tracking-widest uppercase text-sky-600 dark:text-sky-400">Wealth HQ Balance</span>
            <h2 className="text-4xl md:text-6xl font-black tracking-tight font-sans leading-none drop-shadow-sm">
              {formatMoney(financialStats.netWorth, primaryCurrency)}
            </h2>
            <p className="text-sm text-sky-700/80 dark:text-sky-300 font-medium">
              Active wealth assets compound net of all identified long-term liabilities.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 md:gap-8 border-t md:border-t-0 md:border-l border-sky-200 dark:border-sky-800/80 pt-6 md:pt-0 md:pl-8">
            <div className="space-y-1">
              <span className="text-[10px] font-bold tracking-wider uppercase text-sky-600 dark:text-sky-400 block">Liquid Cash</span>
              <span className="text-base font-black text-sky-900 dark:text-sky-100">{formatMoney(financialStats.cashAndBanks, primaryCurrency)}</span>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-bold tracking-wider uppercase text-sky-600 dark:text-sky-400 block">Investments</span>
              <span className="text-base font-black text-sky-900 dark:text-sky-100">{formatMoney(financialStats.investments, primaryCurrency)}</span>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-bold tracking-wider uppercase text-sky-600 dark:text-sky-400 block">Liabilities</span>
              <span className="text-base font-black text-red-600 dark:text-red-400">-{formatMoney(financialStats.liabilities, primaryCurrency)}</span>
            </div>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="relative z-10 mt-8 bg-white/40 dark:bg-sky-950/40 p-4 rounded-2xl border border-sky-200/50 dark:border-sky-800/50 backdrop-blur-sm">
          <div className="flex items-center justify-between text-xs text-sky-800 dark:text-sky-200 mb-3 font-bold uppercase tracking-wider">
            <span>Asset Allocation</span>
            <div className="flex gap-4">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-md bg-emerald-400 dark:bg-emerald-500 shadow-sm" /> Cash ({ratio.cashPercent}%)</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-md bg-sky-400 dark:bg-sky-500 shadow-sm" /> Investments ({ratio.investPercent}%)</span>
            </div>
          </div>
          <div className="w-full h-4 bg-sky-200/50 dark:bg-sky-900 rounded-full overflow-hidden flex gap-0.5 p-0.5">
            <div style={{ width: `${ratio.cashPercent}%` }} className="bg-emerald-400 dark:bg-emerald-500 h-full rounded-full" title={`Cash: ${ratio.cashPercent}%`} />
            <div style={{ width: `${ratio.investPercent}%` }} className="bg-sky-400 dark:bg-sky-500 h-full rounded-full" title={`Investments: ${ratio.investPercent}%`} />
            <div style={{ width: `${Math.max(0, 100 - ratio.cashPercent - ratio.investPercent)}%` }} className="bg-sky-300/50 dark:bg-sky-700 h-full rounded-full" title="Other / Liabilities" />
          </div>
        </div>
      </div>

      {/* 4. KEY METRICS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Cash & Banks (Emerald) */}
        <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border-2 border-emerald-200 dark:border-emerald-800/50 rounded-3xl p-6 hover:-translate-y-1 hover:shadow-lg transition-all shadow-sm group relative overflow-hidden cursor-pointer" onClick={() => onNavigate("ledger")}>
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-200/40 rounded-full blur-xl -translate-y-1/2 translate-x-1/3 group-hover:scale-150 transition-transform"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">Liquid Cash</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 flex items-center justify-center">
                <DollarSign size={16} strokeWidth={3} />
              </div>
            </div>
            <h3 className="text-3xl font-black text-emerald-950 dark:text-emerald-50 tracking-tight">
              {formatMoney(financialStats.cashAndBanks, primaryCurrency)}
            </h3>
            <div className="flex items-center gap-2 mt-4 pt-4 border-t-2 border-emerald-100 dark:border-emerald-900/50">
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Open Ledger</span>
              <ArrowRight size={14} className="text-emerald-500 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </div>

        {/* Investment Portfolio (Sky) */}
        <div className="bg-sky-50/50 dark:bg-sky-950/20 border-2 border-sky-200 dark:border-sky-800/50 rounded-3xl p-6 hover:-translate-y-1 hover:shadow-lg transition-all shadow-sm group relative overflow-hidden cursor-pointer" onClick={() => onNavigate("networth")}>
          <div className="absolute top-0 right-0 w-24 h-24 bg-sky-200/40 rounded-full blur-xl -translate-y-1/2 translate-x-1/3 group-hover:scale-150 transition-transform"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-black text-sky-600 dark:text-sky-400 uppercase tracking-widest">Investments</span>
              <div className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-900/50 text-sky-600 flex items-center justify-center">
                <TrendIcon size={16} strokeWidth={3} />
              </div>
            </div>
            <h3 className="text-3xl font-black text-sky-950 dark:text-sky-50 tracking-tight">
              {formatMoney(financialStats.investments, primaryCurrency)}
            </h3>
            <div className="flex items-center gap-2 mt-4 pt-4 border-t-2 border-sky-100 dark:border-sky-900/50">
              <span className="text-xs font-bold text-sky-700 dark:text-sky-300">View Assets</span>
              <ArrowRight size={14} className="text-sky-500 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </div>

        {/* Discipline Index (Pink) */}
        <div className="bg-pink-50/50 dark:bg-pink-950/20 border-2 border-pink-200 dark:border-pink-800/50 rounded-3xl p-6 hover:-translate-y-1 hover:shadow-lg transition-all shadow-sm group relative overflow-hidden cursor-pointer" onClick={() => onNavigate("lifeos")}>
          <div className="absolute top-0 right-0 w-24 h-24 bg-pink-200/40 rounded-full blur-xl -translate-y-1/2 translate-x-1/3 group-hover:scale-150 transition-transform"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-black text-pink-600 dark:text-pink-400 uppercase tracking-widest">Life OS Score</span>
              <div className="w-8 h-8 rounded-xl bg-pink-100 dark:bg-pink-900/50 text-pink-600 flex items-center justify-center">
                <Heart size={16} strokeWidth={3} />
              </div>
            </div>
            <h3 className="text-3xl font-black text-pink-950 dark:text-pink-50 tracking-tight">
              {lifeStats.overallLifeScore}<span className="text-lg text-pink-400">/100</span>
            </h3>
            <div className="flex items-center gap-2 mt-4 pt-4 border-t-2 border-pink-100 dark:border-pink-900/50">
              <span className="text-xs font-bold text-pink-700 dark:text-pink-300">Track Habits</span>
              <ArrowRight size={14} className="text-pink-500 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </div>

        {/* Startup Runway (Orange) */}
        <div className="bg-orange-50/50 dark:bg-orange-950/20 border-2 border-orange-200 dark:border-orange-800/50 rounded-3xl p-6 hover:-translate-y-1 hover:shadow-lg transition-all shadow-sm group relative overflow-hidden cursor-pointer" onClick={() => onNavigate("businessos")}>
          <div className="absolute top-0 right-0 w-24 h-24 bg-orange-200/40 rounded-full blur-xl -translate-y-1/2 translate-x-1/3 group-hover:scale-150 transition-transform"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-black text-orange-600 dark:text-orange-400 uppercase tracking-widest">Startup Runway</span>
              <div className="w-8 h-8 rounded-xl bg-orange-100 dark:bg-orange-900/50 text-orange-600 flex items-center justify-center">
                <Building size={16} strokeWidth={3} />
              </div>
            </div>
            <h3 className="text-3xl font-black text-orange-950 dark:text-orange-50 tracking-tight">
              {businessStats.runway} <span className="text-lg text-orange-400">Months</span>
            </h3>
            <div className="flex items-center gap-2 mt-4 pt-4 border-t-2 border-orange-100 dark:border-orange-900/50">
              <span className="text-xs font-bold text-orange-700 dark:text-orange-300">Business Lab</span>
              <ArrowRight size={14} className="text-orange-500 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </div>

      </div>

      {/* 5. WEALTH GROWTH GRAPH */}
      <div className="bg-white dark:bg-neutral-900 border-2 border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 md:p-8 shadow-sm text-left relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-100 dark:border-neutral-850/60 relative z-10">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-900 dark:text-white font-sans">
              Asset Evolution & Cash Flow Graph
            </h2>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1">
              Select matrix metrics to project historical tracking.
            </p>
          </div>

          {/* Segment Toggle */}
          <div className="flex bg-neutral-100 dark:bg-neutral-850 p-1 rounded-xl self-start sm:self-auto border border-neutral-200/20">
            <button
              onClick={() => { setActiveChartTab("cashflow"); setHoveredPoint(null); }}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                activeChartTab === "cashflow"
                  ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-450 hover:text-neutral-700 dark:hover:text-neutral-300"
              }`}
            >
              Cashflow Trend
            </button>
            <button
              onClick={() => { setActiveChartTab("assets"); setHoveredPoint(null); }}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                activeChartTab === "assets"
                  ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-450 hover:text-neutral-700 dark:hover:text-neutral-300"
              }`}
            >
              Net Worth Progress
            </button>
            <button
              onClick={() => { setActiveChartTab("discipline"); setHoveredPoint(null); }}
              className={`py-1.5 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                activeChartTab === "discipline"
                  ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-450 hover:text-neutral-700 dark:hover:text-neutral-300"
              }`}
            >
              Habit History
            </button>
          </div>
        </div>

        <div className="pt-6 relative">
          {/* TAB 1: Cash Flow Bezier Line Chart */}
          {activeChartTab === "cashflow" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-neutral-500 font-medium">Inflows (Income)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-400" />
                    <span className="text-neutral-500 font-medium">Outflows (Expenses)</span>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-neutral-450 uppercase">7-Day Interval (Click nodes for tooltips)</span>
              </div>

              <div className="relative w-full h-48 bg-neutral-50/50 dark:bg-neutral-950/20 border border-neutral-100 dark:border-neutral-850 rounded-2xl p-4 flex items-center justify-center overflow-visible">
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
                  <line x1="20" y1="20" x2="480" y2="20" stroke="currentColor" className="text-neutral-200/40 dark:text-neutral-800/40" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="70" x2="480" y2="70" stroke="currentColor" className="text-neutral-200/40 dark:text-neutral-800/40" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="120" x2="480" y2="120" stroke="currentColor" className="text-neutral-200/40 dark:text-neutral-800/40" strokeWidth="1" strokeDasharray="3,3" />

                  {/* Filled Area Gradients */}
                  {incomeLineSvg?.points?.length > 0 && (
                    <path
                      d={`${incomeLineSvg.path} L ${incomeLineSvg.points[incomeLineSvg.points.length - 1].x} 120 L ${incomeLineSvg.points[0].x} 120 Z`}
                      fill="url(#incomeGradient)"
                      opacity="0.04"
                    />
                  )}
                  {expenseLineSvg?.points?.length > 0 && (
                    <path
                      d={`${expenseLineSvg.path} L ${expenseLineSvg.points[expenseLineSvg.points.length - 1].x} 120 L ${expenseLineSvg.points[0].x} 120 Z`}
                      fill="url(#expenseGradient)"
                      opacity="0.03"
                    />
                  )}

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

                  {incomeLineSvg?.path && (
                    <path d={incomeLineSvg.path} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" />
                  )}
                  {expenseLineSvg?.path && (
                    <path d={expenseLineSvg.path} fill="none" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" />
                  )}

                  {/* Interactive Nodes */}
                  {incomeLineSvg?.points?.map((p, idx) => (
                    <circle
                      key={`inc-node-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      className="fill-white dark:fill-neutral-900 stroke-emerald-500 stroke-2 cursor-pointer hover:r-5 transition-all"
                      onClick={(e) => {
                        const bounds = e.currentTarget.parentElement?.getBoundingClientRect();
                        if (bounds) {
                           setHoveredPoint({
                             x: (p.x / 500) * bounds.width,
                             y: (p.y / 140) * bounds.height,
                             label: `Income on ${cashData.daysLabel[idx]}`,
                             val: formatMoney(cashData.incomePoints[idx], primaryCurrency)
                           });
                        }
                      }}
                    />
                  ))}

                  {expenseLineSvg?.points?.map((p, idx) => (
                    <circle
                      key={`exp-node-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      className="fill-white dark:fill-neutral-900 stroke-red-400 stroke-2 cursor-pointer hover:r-5 transition-all"
                      onClick={(e) => {
                        const bounds = e.currentTarget.parentElement?.getBoundingClientRect();
                        if (bounds) {
                           setHoveredPoint({
                             x: (p.x / 500) * bounds.width,
                             y: (p.y / 140) * bounds.height,
                             label: `Expense on ${cashData.daysLabel[idx]}`,
                             val: formatMoney(cashData.expensePoints[idx], primaryCurrency)
                           });
                        }
                      }}
                    />
                  ))}
                </svg>
              </div>

              <div className="flex justify-between items-center px-4 font-mono text-[9px] text-neutral-400 dark:text-neutral-500">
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
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-neutral-500">Long Term Portfolio Trend</span>
                <span className="text-[10px] font-mono text-neutral-450 uppercase">Last 6 Intervals</span>
              </div>

              <div className="relative w-full h-48 bg-neutral-50/50 dark:bg-neutral-950/20 border border-neutral-100 dark:border-neutral-850 rounded-2xl p-4 flex items-center justify-center overflow-visible">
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
                  <line x1="20" y1="20" x2="480" y2="20" stroke="currentColor" className="text-neutral-200/40 dark:text-neutral-800/40" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="70" x2="480" y2="70" stroke="currentColor" className="text-neutral-200/40 dark:text-neutral-800/40" strokeWidth="1" strokeDasharray="3,3" />
                  <line x1="20" y1="120" x2="480" y2="120" stroke="currentColor" className="text-neutral-200/40 dark:text-neutral-800/40" strokeWidth="1" strokeDasharray="3,3" />

                  {nwLineSvg?.points?.length > 0 && (
                    <path
                      d={`${nwLineSvg.path} L ${nwLineSvg.points[nwLineSvg.points.length - 1].x} 120 L ${nwLineSvg.points[0].x} 120 Z`}
                      fill="url(#nwGradient)"
                      opacity="0.04"
                    />
                  )}

                  <defs>
                    <linearGradient id="nwGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {nwLineSvg?.path && (
                    <path d={nwLineSvg.path} fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
                  )}

                  {nwLineSvg?.points?.map((p, idx) => (
                    <circle
                      key={`nw-node-${idx}`}
                      cx={p.x}
                      cy={p.y}
                      r="4.5"
                      className="fill-white dark:fill-neutral-900 stroke-blue-500 stroke-2 cursor-pointer hover:r-5 transition-all"
                      onClick={(e) => {
                        const bounds = e.currentTarget.parentElement?.getBoundingClientRect();
                        if (bounds) {
                           setHoveredPoint({
                             x: (p.x / 500) * bounds.width,
                             y: (p.y / 140) * bounds.height,
                             label: `Balance Period: ${nwSeries[idx].label}`,
                             val: formatMoney(nwSeries[idx].val, primaryCurrency)
                           });
                        }
                      }}
                    />
                  ))}
                </svg>
              </div>

              <div className="flex justify-between items-center px-4 font-mono text-[9px] text-neutral-400 dark:text-neutral-500">
                {nwSeries.map((n, i) => (
                  <span key={i}>{n.label}</span>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Habit Consistency Log (Heatmap-like elements in slider tabs) */}
          {activeChartTab === "discipline" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>Daily Discipline Log Intervals</span>
                <div className="flex items-center gap-1.5 text-[9px] font-mono text-neutral-400">
                  <span>Less</span>
                  <span className="w-2.5 h-2.5 rounded bg-neutral-100 dark:bg-neutral-800" />
                  <span className="w-2.5 h-2.5 rounded bg-emerald-100 dark:bg-emerald-950/40" />
                  <span className="w-2.5 h-2.5 rounded bg-emerald-300 dark:bg-emerald-800" />
                  <span className="w-2.5 h-2.5 rounded bg-emerald-500" />
                  <span>More</span>
                </div>
              </div>

              <div className="p-5 bg-neutral-50/50 dark:bg-neutral-950/20 border border-neutral-100 dark:border-neutral-850 rounded-2xl">
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5 justify-items-center">
                  {disciplineBlocks.map((day, idx) => {
                    let bg = "bg-neutral-100 dark:bg-neutral-800 hover:border-neutral-300";
                    let text = "text-neutral-500";
                    if (day.lifeScore > 75) {
                      bg = "bg-emerald-500 text-white";
                    } else if (day.lifeScore > 45) {
                      bg = "bg-emerald-300 dark:bg-emerald-800 text-emerald-950 dark:text-emerald-100";
                    } else if (day.lifeScore > 1) {
                      bg = "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400";
                    }

                    return (
                      <div
                        key={idx}
                        className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all hover:scale-105 select-none ${bg}`}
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

      {/* TWO COLUMN GRID FOR REMAINDER SECTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: 6. RECENT ACTIVITY & 7. GOALS */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* 6. RECENT ACTIVITY TIMELINE (Cyan) */}
          <div className="bg-cyan-50/50 dark:bg-cyan-950/20 border-2 border-cyan-200 dark:border-cyan-800/50 rounded-3xl p-6 md:p-8 shadow-sm text-left relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-300/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none"></div>
            
            <div className="relative z-10 flex items-center justify-between border-b-2 border-cyan-100 dark:border-cyan-900/50 pb-4 mb-6">
              <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-400 font-bold uppercase tracking-widest text-xs">
                <Compass size={18} />
                <h2>Chronological System Log</h2>
              </div>
              <span className="text-[10px] font-bold text-cyan-600 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-900/50 px-2 py-0.5 rounded-md uppercase tracking-wider">
                Unified Feed
              </span>
            </div>

            <div className="space-y-6 relative pl-4 border-l-2 border-cyan-200 dark:border-cyan-800/80 z-10">
              {combinedActivities.length > 0 ? (
                combinedActivities.map((act) => (
                  <div key={act.id} className="relative group">
                    {/* Node Dot icon anchor */}
                    <div className="absolute -left-[23px] top-1 w-4 h-4 rounded-full bg-white dark:bg-cyan-950 border-4 border-cyan-200 dark:border-cyan-700 group-hover:border-cyan-400 transition-colors flex items-center justify-center">
                      <div className={`w-1.5 h-1.5 rounded-full ${act.type === "transaction" ? "bg-emerald-500" : act.type === "life" ? "bg-pink-500" : "bg-orange-500"}`} />
                    </div>

                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-bold text-cyan-600/70 dark:text-cyan-400/70 block mb-1 tracking-wider uppercase">
                          {act.date ? new Date(act.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Today"}
                        </span>
                        <h4 className="text-sm font-black text-cyan-950 dark:text-cyan-50 leading-snug tracking-tight">
                          {act.title}
                        </h4>
                        <p className="text-[11px] font-medium text-cyan-800/70 dark:text-cyan-300 mt-1 leading-normal">
                          {act.subtitle}
                        </p>
                      </div>

                      {act.valText && (
                        <span className={`text-xs font-black shrink-0 py-1.5 px-3 rounded-xl border ${
                          act.isPositive === true 
                            ? "bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800" 
                            : act.isPositive === false
                            ? "bg-red-50/80 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800"
                            : "bg-cyan-100/50 dark:bg-cyan-900/30 text-cyan-800 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800"
                        }`}>
                          {act.valText}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-cyan-600/70 italic py-2 pl-2 font-medium">
                  No historical parameters parsed yet. Populate data across tabs to synchronize active logs.
                </p>
              )}
            </div>
          </div>

          {/* 7. GOALS SECTION (Yellow/Amber) */}
          <div className="bg-amber-50/50 dark:bg-amber-950/20 border-2 border-amber-200 dark:border-amber-800/50 rounded-3xl p-6 md:p-8 shadow-sm text-left relative overflow-hidden">
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-300/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/3 pointer-events-none"></div>

            <div className="relative z-10 flex items-center justify-between border-b-2 border-amber-100 dark:border-amber-900/50 pb-4 mb-5">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold uppercase tracking-widest text-xs">
                <Target size={18} />
                <h2>Target Objectives & Key Results</h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
              
              <div className="p-5 bg-white/60 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60 rounded-2xl flex flex-col justify-between backdrop-blur-sm shadow-sm">
                <div>
                  <span className="text-[10px] text-amber-600 dark:text-amber-500 uppercase tracking-widest font-black block">
                    ACTIVE STARTUP OKRs
                  </span>
                  {businessStats.kpis ? (
                    <p className="text-sm font-medium text-amber-950 dark:text-amber-50 mt-3 leading-relaxed border-l-4 border-amber-300 dark:border-amber-700 pl-3">
                      "{businessStats.kpis}"
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-amber-700/60 mt-3 italic">
                      No startup milestones written in this period. Use the Business OS panel to register targets.
                    </p>
                  )}
                </div>

                <div className="mt-5 flex gap-2 flex-wrap">
                  <span className="text-[9px] font-black text-orange-700 bg-orange-100 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800/50 rounded-lg px-2.5 py-1 tracking-wider">
                    MRR TARGET RUNNING
                  </span>
                  <span className="text-[9px] font-black text-amber-700 bg-amber-100 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/50 rounded-lg px-2.5 py-1 tracking-wider">
                    SYSTEM COMPOUNDING
                  </span>
                </div>
              </div>

              <div className="p-5 bg-white/60 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60 rounded-2xl space-y-3 backdrop-blur-sm shadow-sm flex flex-col justify-center">
                <span className="text-[10px] text-amber-600 dark:text-amber-500 uppercase tracking-widest font-black block">
                  HABIT CONSTANCY SCORE
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-black text-amber-950 dark:text-amber-50 tracking-tight">
                    {lifeStats.consistencyScore}%
                  </span>
                  <span className="text-[10px] text-amber-700/70 font-bold uppercase tracking-widest">consistency</span>
                </div>
                <p className="text-[11px] font-medium text-amber-800/80 leading-relaxed mt-1">
                  Calculated dynamically from consecutive logged focus intervals reaching or exceeding target velocities.
                </p>
                <div className="w-full bg-amber-200/50 dark:bg-amber-900/50 h-2.5 rounded-full overflow-hidden mt-2 p-0.5">
                  <div style={{ width: `${lifeStats.consistencyScore}%` }} className="bg-amber-500 h-full rounded-full shadow-sm" />
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: 8. AI INSIGHTS SECTION (Purple) */}
        <div className="space-y-6">
          <div className="bg-purple-50/50 dark:bg-purple-950/20 border-2 border-purple-200 dark:border-purple-800/50 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden flex flex-col justify-between h-full min-h-[380px] text-left group">
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-400/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none transition-transform group-hover:scale-110 duration-700"></div>
            
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-2 border-b-2 border-purple-100 dark:border-purple-900/50 pb-4 mb-4 text-purple-700 dark:text-purple-400 font-bold uppercase tracking-widest text-xs">
                <Cpu size={18} />
                <span>AI INTELLIGENCE MODULE</span>
              </div>

              <h2 className="text-2xl font-black text-purple-950 dark:text-purple-50 tracking-tight font-sans">
                AI CFO Insights
              </h2>
              <p className="text-xs font-medium text-purple-800/80 dark:text-purple-300 leading-relaxed">
                Automated predictive analysis, portfolio balancing audits, and lifestyle efficiency projections are ready.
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
                    <div className="bg-white/60 dark:bg-purple-950/40 rounded-2xl p-5 border border-purple-200/60 dark:border-purple-800/60 space-y-3 mt-4 backdrop-blur-sm shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-purple-600 uppercase tracking-widest">Health Matrix Index</span>
                        <span className="text-[9px] font-bold text-purple-700/60 bg-purple-100 dark:bg-purple-900/50 px-2 py-0.5 rounded-md">
                          {new Date(latestBriefing.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-3xl font-black text-purple-900 dark:text-purple-100 font-sans tracking-tight">
                          {healthScore ? `${healthScore}/100` : "Active"}
                        </span>
                        <span className="text-[9px] text-purple-700 bg-purple-100 dark:bg-purple-900/40 border border-purple-200 dark:border-purple-800/60 rounded px-1.5 py-0.5 font-black uppercase tracking-wider">
                          CFO ADVICE
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-purple-800/80 dark:text-purple-300 leading-relaxed line-clamp-4 italic">
                        "{latestBriefing.answer?.substring(0, 180)}..."
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3 pt-2 text-xs font-medium text-purple-800/80 dark:text-purple-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-purple-500 shrink-0" />
                      <span>Interactive asset compounding projections</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-purple-500 shrink-0" />
                      <span>Continuous run-rate audit</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-purple-500 shrink-0" />
                      <span>Digital Twin behavioral simulations</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              onClick={() => onNavigate("ai")}
              className="mt-8 w-full bg-purple-900 hover:bg-purple-800 text-white font-bold py-3 px-4 rounded-xl text-center text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors relative z-10"
            >
              <span>{aiDecisions?.some(log => log.type === "cfo_briefing") ? "Consult AI CFO" : "Initialize Advisor"}</span>
              <ChevronRight size={13} className="text-purple-200 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
