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
      <div className="bg-[#fcfcfb] dark:bg-neutral-850/30 border border-neutral-200/50 dark:border-neutral-800/60 rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-[0_4px_24px_rgb(0,0,0,0.01)]">
        <div className="absolute top-0 left-0 w-1.5 h-full bg-neutral-300 dark:bg-neutral-700" />
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2 text-neutral-805 dark:text-neutral-100 font-semibold text-sm font-sans uppercase tracking-wider">
              <Calendar size={16} className="text-neutral-500" />
              <span>Today's System Briefing</span>
            </div>
            
            <div className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed space-y-3">
              <p>
                Your private workspace shows high structural discipline. Financial assets are steady with a <strong className="text-neutral-900 dark:text-white font-semibold">{financialStats.savingsRate}% savings rate</strong> this cycle. You have <strong className="text-neutral-900 dark:text-white font-semibold">{formatMoney(financialStats.remainingBudget, primaryCurrency)}</strong> in discretionary buffer.
              </p>
              <p>
                In your Life OS ledger, the habits average is <strong className="text-neutral-900 dark:text-white font-semibold">{lifeStats.overallLifeScore}/100</strong> with a stable study output of <strong className="text-neutral-905 dark:text-neutral-105 font-semibold">{lifeStats.avgStudy} hours per day</strong>. Your startup runway remains at <strong className="text-neutral-900 dark:text-white font-semibold">{businessStats.runway} months</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-4 border-t md:border-t-0 md:border-l border-neutral-150 dark:border-neutral-800/80 md:pl-8 pt-4 md:pt-0">
            <span className="text-xs font-mono tracking-wider uppercase text-neutral-450 dark:text-neutral-400 block font-bold">
              DAILY ACTION LEDGER
            </span>
            <div className="space-y-3">
              {todoList.map(todo => (
                <label 
                  key={todo.id} 
                  className="flex items-start gap-3 text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none"
                >
                  <input 
                    type="checkbox" 
                    checked={todo.checked}
                    onChange={() => toggleTodo(todo.id)}
                    className="mt-0.5 rounded border-neutral-300 dark:border-neutral-700 text-neutral-700 focus:ring-0 cursor-pointer w-4 h-4 shrink-0" 
                  />
                  <span className={todo.checked ? "line-through text-neutral-400 dark:text-neutral-500" : "text-neutral-750 dark:text-neutral-300"}>
                    {todo.text}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. NET WORTH HERO CARD */}
      <div className="bg-[#fdfdfc] dark:bg-neutral-900 text-neutral-900 dark:text-white rounded-3xl p-8 relative overflow-hidden shadow-[0_4px_24px_rgb(0,0,0,0.02)] border border-neutral-200/80 dark:border-neutral-800/30">
        {/* Soft elegant linear background accents */}
        <div className="absolute inset-0 bg-gradient-to-tr from-neutral-100/60 via-transparent to-neutral-100/40 dark:from-neutral-900/10 dark:to-neutral-800/10 opacity-70 pointer-events-none" />
        <div className="absolute top-0 right-0 w-72 h-72 bg-radial from-neutral-200/50 dark:from-neutral-800/20 via-transparent to-transparent rounded-full pointer-events-none blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2">
            <span className="text-[10px] font-mono tracking-widest uppercase text-neutral-450">Consolidated Holdings Balance</span>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-neutral-900 dark:text-white font-sans leading-none">
              {formatMoney(financialStats.netWorth, primaryCurrency)}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Active wealth assets compound net of all identified long-term liabilities.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 md:gap-8 border-t md:border-t-0 md:border-l border-neutral-200 dark:border-neutral-800/80 pt-6 md:pt-0 md:pl-8">
            <div className="space-y-1">
              <span className="text-[9px] font-mono tracking-wider uppercase text-neutral-450 block">Liquid Cash</span>
              <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">{formatMoney(financialStats.cashAndBanks, primaryCurrency)}</span>
            </div>
            <div className="space-y-1">
              <span className="text-[9px] font-mono tracking-wider uppercase text-neutral-450 block">Investments</span>
              <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">{formatMoney(financialStats.investments, primaryCurrency)}</span>
            </div>
            <div className="space-y-1">
              <span className="text-[9px] font-mono tracking-wider uppercase text-neutral-450 block">Liabilities</span>
              <span className="text-sm font-semibold text-red-500 dark:text-red-400">-{formatMoney(financialStats.liabilities, primaryCurrency)}</span>
            </div>
          </div>
        </div>

        {/* Apple Storage Style Progress Indicator */}
        <div className="relative z-10 mt-8">
          <div className="flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400 mb-2 font-mono">
            <span>Asset Ratio Overview</span>
            <div className="flex gap-4">
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" /> Cash ({ratio.cashPercent}%)</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-500 dark:bg-blue-400" /> Investments ({ratio.investPercent}%)</span>
            </div>
          </div>
          <div className="w-full h-2.5 bg-neutral-150 dark:bg-neutral-800 rounded-full overflow-hidden flex">
            <div style={{ width: `${ratio.cashPercent}%` }} className="bg-emerald-500 dark:bg-emerald-400 h-full" title={`Cash: ${ratio.cashPercent}%`} />
            <div style={{ width: `${ratio.investPercent}%` }} className="bg-blue-500 dark:bg-blue-400 h-full" title={`Investments: ${ratio.investPercent}%`} />
            <div style={{ width: `${Math.max(0, 100 - ratio.cashPercent - ratio.investPercent)}%` }} className="bg-neutral-300 dark:bg-neutral-600 h-full" title="Other / Liabilities" />
          </div>
        </div>
      </div>

      {/* 4. KEY METRICS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Cash & Banks */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-2xl p-6 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-[0_4px_12px_rgb(0,0,0,0.01)] group relative">
          <div className="flex items-center justify-between mb-3 text-neutral-450">
            <span className="text-[10px] font-semibold uppercase tracking-wider font-sans">Liquid Cash</span>
            <span className="p-1 rounded-md bg-neutral-50 dark:bg-neutral-850 border border-neutral-150 dark:border-neutral-800 text-neutral-500">
              <DollarSign size={14} />
            </span>
          </div>
          <h3 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
            {formatMoney(financialStats.cashAndBanks, primaryCurrency)}
          </h3>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1.5">
            Active capital across banking & ledger accounts.
          </p>
          <button 
            onClick={() => onNavigate("ledger")}
            className="text-[11px] font-medium text-neutral-450 group-hover:text-neutral-800 dark:group-hover:text-neutral-200 flex items-center gap-1 transition-colors mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-850 w-full"
          >
            <span>View ledger</span>
            <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Investment Portfolio */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-2xl p-6 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-[0_4px_12px_rgb(0,0,0,0.01)] group relative">
          <div className="flex items-center justify-between mb-3 text-neutral-450">
            <span className="text-[10px] font-semibold uppercase tracking-wider font-sans">Capital Investments</span>
            <span className="p-1 rounded-md bg-neutral-50 dark:bg-neutral-850 border border-neutral-150 dark:border-neutral-800 text-neutral-500">
              <TrendIcon size={14} />
            </span>
          </div>
          <h3 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
            {formatMoney(financialStats.investments, primaryCurrency)}
          </h3>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1.5">
            Allocated wealth in growth assets & holdings.
          </p>
          <button 
            onClick={() => onNavigate("networth")}
            className="text-[11px] font-medium text-neutral-450 group-hover:text-neutral-800 dark:group-hover:text-neutral-200 flex items-center gap-1 transition-colors mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-850 w-full"
          >
            <span>Assets balance</span>
            <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Discipline Index */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-2xl p-6 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-[0_4px_12px_rgb(0,0,0,0.01)] group relative">
          <div className="flex items-center justify-between mb-3 text-neutral-450">
            <span className="text-[10px] font-semibold uppercase tracking-wider font-sans">Discipline Index</span>
            <span className="p-1 rounded-md bg-neutral-50 dark:bg-neutral-850 border border-neutral-150 dark:border-neutral-800 text-red-500/80">
              <Heart size={14} />
            </span>
          </div>
          <h3 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
            {lifeStats.overallLifeScore}/100
          </h3>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1.5">
            Daily focus metrics: averaging <strong className="text-neutral-600 dark:text-neutral-400 font-semibold">{lifeStats.avgStudy} hrs study/d</strong>.
          </p>
          <button 
            onClick={() => onNavigate("lifeos")}
            className="text-[11px] font-medium text-neutral-450 group-hover:text-neutral-800 dark:group-hover:text-neutral-200 flex items-center gap-1 transition-colors mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-850 w-full"
          >
            <span>Life parameters</span>
            <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        {/* Startup Runway */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-2xl p-6 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all shadow-[0_4px_12px_rgb(0,0,0,0.01)] group relative">
          <div className="flex items-center justify-between mb-3 text-neutral-450">
            <span className="text-[10px] font-semibold uppercase tracking-wider font-sans">Startup Runway</span>
            <span className="p-1 rounded-md bg-neutral-50 dark:bg-neutral-850 border border-neutral-150 dark:border-neutral-800 text-neutral-500">
              <Building size={14} />
            </span>
          </div>
          <h3 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
            {businessStats.runway} Months
          </h3>
          <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1.5">
            Monthly recurring inflow: <strong className="text-neutral-600 dark:text-neutral-400 font-semibold">{formatMoney(businessStats.revenue, primaryCurrency)}</strong>.
          </p>
          <button 
            onClick={() => onNavigate("businessos")}
            className="text-[11px] font-medium text-neutral-450 group-hover:text-neutral-800 dark:group-hover:text-neutral-200 flex items-center gap-1 transition-colors mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-850 w-full"
          >
            <span>Startup board</span>
            <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

      </div>

      {/* 5. WEALTH GROWTH GRAPH */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_24px_rgb(0,0,0,0.015)] text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-100 dark:border-neutral-850/60">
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
          
          {/* 6. RECENT ACTIVITY TIMELINE */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_24px_rgb(0,0,0,0.01)] text-left">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850/60 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <Compass size={16} className="text-neutral-450" />
                <h2 className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-400">
                  Chronological System Log
                </h2>
              </div>
              <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-500 bg-neutral-50 dark:bg-neutral-850 px-2 py-0.5 rounded">
                Unified Feed
              </span>
            </div>

            <div className="space-y-6 relative pl-3.5 border-l border-neutral-100 dark:border-neutral-850">
              {combinedActivities.length > 0 ? (
                combinedActivities.map((act) => (
                  <div key={act.id} className="relative group">
                    {/* Node Dot icon anchor */}
                    <div className="absolute -left-[20.5px] top-1 w-3 h-3 rounded-full bg-white dark:bg-neutral-900 border-2 border-neutral-300 dark:border-neutral-700 group-hover:border-neutral-500 transition-colors flex items-center justify-center">
                      <div className={`w-1 h-1 rounded-full ${act.type === "transaction" ? "bg-emerald-500" : act.type === "life" ? "bg-blue-400" : "bg-purple-400"}`} />
                    </div>

                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-500 block mb-0.5">
                          {act.date ? new Date(act.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Today"}
                        </span>
                        <h4 className="text-xs font-bold text-neutral-900 dark:text-white leading-snug">
                          {act.title}
                        </h4>
                        <p className="text-[11px] text-neutral-450 dark:text-neutral-500 mt-0.5 leading-normal">
                          {act.subtitle}
                        </p>
                      </div>

                      {act.valText && (
                        <span className={`text-xs font-mono font-bold shrink-0 py-1 px-2.5 rounded-lg ${
                          act.isPositive === true 
                            ? "bg-emerald-50/50 dark:bg-emerald-950/10 text-emerald-600 dark:text-emerald-400" 
                            : act.isPositive === false
                            ? "bg-red-50/50 dark:bg-red-950/10 text-red-500 dark:text-red-400"
                            : "bg-neutral-50 dark:bg-neutral-850 text-neutral-600 dark:text-neutral-400"
                        }`}>
                          {act.valText}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-neutral-400 italic py-2 pl-2">
                  No historical parameters parsed yet. Populate data across tabs to synchronize active logs.
                </p>
              )}
            </div>
          </div>

          {/* 7. GOALS SECTION */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_24px_rgb(0,0,0,0.01)] text-left">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850/60 pb-4 mb-5">
              <div className="flex items-center gap-2">
                <Target size={15} className="text-neutral-450" />
                <h2 className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-400">
                  Target Objectives & Key Results
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <div className="p-4 bg-[#fbfbfa] dark:bg-neutral-950/10 border border-neutral-150 dark:border-neutral-850/80 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-500 uppercase tracking-widest font-bold block">
                    ACTIVE STARTUP OKRs
                  </span>
                  {businessStats.kpis ? (
                    <p className="text-xs text-neutral-700 dark:text-neutral-300 italic mt-3 leading-relaxed border-l-2 border-neutral-300 dark:border-neutral-700 pl-3">
                      "{businessStats.kpis}"
                    </p>
                  ) : (
                    <p className="text-xs text-neutral-400 mt-3 italic">
                      No startup milestones written in this period. Use the Business OS panel to register targets.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex gap-2">
                  <span className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 rounded-lg px-2 py-0.5 tracking-wide font-bold">
                    MRR TARGET RUNNING
                  </span>
                  <span className="text-[9px] font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/10 border border-blue-100 dark:border-blue-900/30 rounded-lg px-2 py-0.5 tracking-wide font-bold">
                    SYSTEM COMPOUNDING
                  </span>
                </div>
              </div>

              <div className="p-4 bg-[#fbfbfa] dark:bg-neutral-950/10 border border-neutral-150 dark:border-neutral-850/80 rounded-2xl space-y-3">
                <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-500 uppercase tracking-widest font-bold block">
                  HABIT CONSTANCY SCORE
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                    {lifeStats.consistencyScore}%
                  </span>
                  <span className="text-[10px] text-neutral-400 font-medium">consistency ratio</span>
                </div>
                <p className="text-[11px] text-neutral-500 leading-relaxed">
                  Calculated dynamically from consecutive logged focus intervals reaching or exceeding target velocities.
                </p>
                <div className="w-full bg-neutral-100 dark:bg-neutral-800 h-1.5 rounded-full overflow-hidden">
                  <div style={{ width: `${lifeStats.consistencyScore}%` }} className="bg-teal-500 h-full rounded-full animate-pulse" />
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: 8. AI INSIGHTS SECTION */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_24px_rgb(0,0,0,0.015)] relative overflow-hidden flex flex-col justify-between h-full min-h-[380px] text-left group">
            
            <div className="relative z-10 space-y-4">
              <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-850 pb-3 mb-4">
                <Cpu size={14} className="text-neutral-450" />
                <span className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-400">
                  AI INTELLIGENCE MODULE
                </span>
              </div>

              <h2 className="text-lg font-bold text-neutral-900 dark:text-white tracking-tight font-sans">
                AI CFO Insights
              </h2>
              <p className="text-xs text-neutral-500 leading-relaxed">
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
                    <div className="bg-[#fbfbfa] dark:bg-neutral-950/20 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850 space-y-3 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-wider">Health Matrix Index</span>
                        <span className="text-[9px] font-mono text-neutral-400">
                          {new Date(latestBriefing.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-extrabold text-emerald-600 font-sans tracking-tight">
                          {healthScore ? `${healthScore}/100` : "Active"}
                        </span>
                        <span className="text-[9px] text-emerald-700 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded px-1.5 py-0.5 font-bold uppercase">
                          CFO ADVICE
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed line-clamp-4 italic">
                        "{latestBriefing.answer?.substring(0, 180)}..."
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3 pt-2 text-xs text-neutral-600 dark:text-neutral-400">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                      <span>Interactive asset compounding projections</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                      <span>Continuous run-rate audit</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                      <span>Digital Twin behavioral simulations</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              onClick={() => onNavigate("ai")}
              className="mt-8 w-full bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-bold py-3 px-4 rounded-xl text-center text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors relative z-10 border border-transparent dark:border-neutral-700/50"
            >
              <span>{aiDecisions?.some(log => log.type === "cfo_briefing") ? "Consult AI CFO" : "Initialize Advisor"}</span>
              <ChevronRight size={13} className="text-white transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
