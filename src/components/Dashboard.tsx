/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import {
  DollarSign,
  TrendingUp,
  Heart,
  Building2,
  ArrowUpRight,
  Check,
  Sparkles,
  Sun,
  Moon,
  Calendar,
  Activity,
  Target,
  Wallet,
  Plus,
  Menu,
  ArrowDownLeft,
  CheckCircle2,
} from "lucide-react";
import {
  FinancialTransaction,
  AssetLiabilityEntry,
  LifeLog,
  BusinessLog,
  AIDecisionLog,
} from "../types";
import { useCurrency } from "../context/CurrencyContext";
import { formatMoney, convertAmount, SUPPORTED_CURRENCIES } from "../utils/currency";
import QuickAddTransactionModal from "./QuickAddTransactionModal";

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
  theme?: "light" | "midnight";
  onToggleTheme?: () => void;
  onOpenMenu?: () => void;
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
  onNavigate,
  theme = "light",
  onToggleTheme,
  onOpenMenu,
}: DashboardProps) {
  const { primaryCurrency, rates, setSystemCurrencies } = useCurrency();
  const [activeChartTab, setActiveChartTab] = useState<"cashflow" | "assets" | "discipline">("cashflow");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [selectedDateOffset, setSelectedDateOffset] = useState(0); // 0 = today
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<"income" | "expense">("expense");
  const [quickToast, setQuickToast] = useState<string | null>(null);

  const openQuickAdd = (type: "income" | "expense" = "expense") => {
    setQuickAddType(type);
    setQuickAddOpen(true);
  };

  const getTxDisplayAmount = (t: FinancialTransaction) => {
    if (t.originalAmount !== undefined && t.originalCurrency) {
      return convertAmount(t.originalAmount, t.originalCurrency, primaryCurrency, rates);
    }
    return t.amount;
  };

  // Daily checklist state (preserved)
  const [todoList, setTodoList] = useState([
    { id: 1, text: "Check asset allocation balances", checked: true },
    { id: 2, text: "Log today's study & focus sessions", checked: false },
    { id: 3, text: "Review active startup runway milestones", checked: false },
  ]);

  const toggleTodo = (id: number) => {
    setTodoList((prev) => prev.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)));
  };

  // Financial status label
  const statusLabel =
    financialStats.netWorth > 100000
      ? "High Growth"
      : financialStats.netWorth > 25000
      ? "Steady Compounding"
      : "Building Base";

  // 7-day calendar strip (reference screen 2)
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const offset = i - 3;
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return {
      offset,
      dayNum: d.getDate(),
      dayName: d.toLocaleDateString(undefined, { weekday: "short" }),
      iso: d.toISOString().split("T")[0],
    };
  });

  // Aggregate last 7 days for vertical capsule bar chart
  const getDailyCashData = () => {
    const rawMap: Record<string, { income: number; expense: number; label: string }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const str = d.toISOString().split("T")[0];
      rawMap[str] = {
        income: 0,
        expense: 0,
        label: d.toLocaleDateString(undefined, { weekday: "short" }),
      };
    }

    transactions.forEach((t) => {
      if (t.date && rawMap[t.date] !== undefined) {
        const amt = getTxDisplayAmount(t);
        if (t.type === "income") rawMap[t.date].income += amt;
        else rawMap[t.date].expense += amt;
      }
    });

    return Object.keys(rawMap).map((k) => ({
      date: k,
      label: rawMap[k].label,
      income: rawMap[k].income,
      expense: rawMap[k].expense,
      net: rawMap[k].income - rawMap[k].expense,
      total: Math.max(rawMap[k].income, rawMap[k].expense),
    }));
  };

  const cashData = getDailyCashData();
  const maxCash = Math.max(...cashData.map((d) => Math.max(d.income, d.expense)), 1);
  const avgDailySpend = Math.round(
    cashData.reduce((s, d) => s + d.expense, 0) / Math.max(1, cashData.length)
  );

  // Net worth series (uses real entries only; clean empty state if none)
  const nwSeries = [...netWorthEntries]
    .filter((entry) => entry.date)
    .slice(0, 7)
    .reverse()
    .map((s) => {
      const d = new Date(s.date + "T00:00:00");
      return {
        label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        val: s.netWorth,
      };
    });
  const maxNw = Math.max(...nwSeries.map((n) => Math.abs(n.val)), 1);

  // Last 30 days habit log grid
  const disciplineBlocks = Array.from({ length: 30 }, (_, idx) => {
    const i = 29 - idx;
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayStr = d.toISOString().split("T")[0];
    const matchingLog = lifeLogs.find((l) => l.date === dayStr);
    return {
      date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      lifeScore: matchingLog ? matchingLog.lifeScore : 0,
      active: !!matchingLog,
    };
  });

  // Asset allocation ratios
  const totalPositiveAssets = Math.max(
    1,
    Math.max(0, financialStats.cashAndBanks) + Math.max(0, financialStats.investments)
  );
  const cashPercent =
    financialStats.cashAndBanks > 0
      ? Math.min(100, Math.round((financialStats.cashAndBanks / totalPositiveAssets) * 100))
      : 0;
  const investPercent =
    financialStats.investments > 0
      ? Math.min(100 - cashPercent, Math.round((financialStats.investments / totalPositiveAssets) * 100))
      : 0;

  // Chronological activity feed
  const combinedActivities = (() => {
    const items: {
      id: string;
      type: "transaction" | "life" | "business";
      date: string;
      title: string;
      subtitle: string;
      valText?: string;
      isPositive?: boolean;
    }[] = [];

    transactions.slice(0, 4).forEach((t) => {
      items.push({
        id: `t-${t.id}`,
        type: "transaction",
        date: t.date || "",
        title: t.description || t.notes || t.category || "Transaction",
        subtitle: t.category || "General",
        valText: `${t.type === "income" ? "+" : "-"}${formatMoney(getTxDisplayAmount(t), primaryCurrency)}`,
        isPositive: t.type === "income",
      });
    });

    lifeLogs.slice(0, 3).forEach((l) => {
      items.push({
        id: `l-${l.id}`,
        type: "life",
        date: l.date || "",
        title: `Life Log · ${l.productivityScore}% productive`,
        subtitle: `Study ${l.studyHours}h · Sleep ${l.sleepHours}h`,
        valText: `${l.lifeScore}/100`,
      });
    });

    businessLogs.slice(0, 3).forEach((b) => {
      const displayProfit =
        b.originalAmounts?.profit !== undefined && b.originalCurrencies?.profit
          ? convertAmount(b.originalAmounts.profit, b.originalCurrencies.profit, primaryCurrency, rates)
          : b.profit;
      items.push({
        id: `b-${b.id}`,
        type: "business",
        date: b.date || "",
        title: `Business · ${b.runway} mo runway`,
        subtitle: b.kpis ? b.kpis.slice(0, 42) + (b.kpis.length > 42 ? "…" : "") : "Monthly update",
        valText: formatMoney(displayProfit, primaryCurrency),
        isPositive: displayProfit >= 0,
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  })();

  // Latest AI CFO Briefing
  const latestBriefing = aiDecisions?.find((log) => log.type === "cfo_briefing");
  const briefingScore = (() => {
    if (!latestBriefing) return null;
    const match =
      latestBriefing.answer.match(/Health Score:\s*(\d+)/i) ||
      latestBriefing.answer.match(/Performance Score:\s*(\d+)/i) ||
      latestBriefing.answer.match(/Score:\s*(\d+)/i);
    return match && match[1] ? parseInt(match[1], 10) : null;
  })();

  const selectedDay = weekDays.find((d) => d.offset === selectedDateOffset) || weekDays[3];

  return (
    <div className="space-y-6 lg:space-y-7 text-ink pb-4">
      {/* 1. Reference-Matched Profile Top Header */}
      <header className="flex items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMenu && (
            <button
              onClick={onOpenMenu}
              aria-label="Open navigation menu"
              className="lg:hidden w-11 h-11 rounded-full bg-nav text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[var(--shadow-soft)]"
            >
              <Menu size={19} strokeWidth={2} />
            </button>
          )}
          <div className="w-11 h-11 rounded-full bg-card hidden lg:flex items-center justify-center text-ink font-semibold text-[15px] shrink-0 shadow-[var(--shadow-soft)]">
            N
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-ink tracking-tight truncate">
              Nihab Al Mahjabin
            </div>
            <div className="text-[12px] text-ink-secondary truncate">
              {statusLabel} ·{" "}
              {new Date().toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="lg:hidden w-11 h-11 rounded-full bg-sage flex items-center justify-center text-ink hover:bg-sage-hover transition-colors cursor-pointer"
            >
              {theme === "light" ? <Moon size={18} strokeWidth={1.9} /> : <Sun size={18} strokeWidth={1.9} />}
            </button>
          )}
          <button
            onClick={() => openQuickAdd("expense")}
            aria-label="Quick add income or expense"
            className="os-btn-circle w-11 h-11 cursor-pointer"
            title="Quick add income or expense"
          >
            <Plus size={19} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      {quickToast && (
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-positive bg-positive-bg px-3.5 py-2 rounded-2xl">
          <CheckCircle2 size={14} />
          <span>{quickToast}</span>
        </div>
      )}

      {/* 2. Confident Display Greeting Headline */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <h1 className="text-[32px] sm:text-[38px] lg:text-[42px] font-medium leading-[1.12] tracking-[-0.03em] text-ink max-w-xl [text-wrap:balance]">
          Personal data that works for you
        </h1>

        {/* Compact Quick Date Strip (Reference Screen 2) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {weekDays.slice(1, 6).map((day) => {
            const active = day.offset === selectedDateOffset;
            return (
              <button
                key={day.iso}
                onClick={() => setSelectedDateOffset(day.offset)}
                className={`min-w-[54px] py-2.5 px-2.5 rounded-[18px] flex flex-col items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
                  active
                    ? "bg-card text-ink shadow-[var(--shadow-card)]"
                    : "bg-sage text-ink-secondary hover:bg-sage-hover"
                }`}
              >
                <span className={`text-[16px] leading-none tabular-nums ${active ? "font-semibold text-ink" : "font-medium text-ink"}`}>
                  {day.dayNum}
                </span>
                <span className="text-[11px] mt-1.5 leading-none text-ink-secondary">
                  {day.dayName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Two-Column Composition on Desktop, Natural Stack on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Signature Rounded Bar Chart + 2-Col Compact Metric Tiles + Spotlight White Card */}
        <div className="lg:col-span-7 space-y-5">
          {/* Signature Muted-Sage Activity Bar Chart Card (Exact Reference Steps Card Style) */}
          <section className="os-card-sage p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
              <div>
                <div className="flex items-center gap-2 text-ink text-[15px] font-medium">
                  <Activity size={17} strokeWidth={2.2} />
                  <span>
                    {activeChartTab === "cashflow"
                      ? "Cashflow"
                      : activeChartTab === "assets"
                      ? "Net Worth"
                      : "Habits"}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-3 p-1 rounded-[14px] bg-black/5 dark:bg-white/8 inline-flex">
                  {[
                    { id: "cashflow", label: "Cashflow" },
                    { id: "assets", label: "Wealth" },
                    { id: "discipline", label: "Habits" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveChartTab(tab.id as "cashflow" | "assets" | "discipline");
                        setHoveredIdx(null);
                      }}
                      className={`px-3 py-1.5 rounded-[10px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                        activeChartTab === tab.id
                          ? "bg-card text-ink shadow-xs"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[28px] sm:text-[32px] font-medium tracking-[-0.03em] leading-none text-ink tabular-nums">
                  {activeChartTab === "cashflow"
                    ? formatMoney(avgDailySpend, primaryCurrency)
                    : activeChartTab === "assets"
                    ? formatMoney(financialStats.netWorth, primaryCurrency)
                    : `${lifeStats.overallLifeScore}`}
                  <span className="text-[12px] font-normal text-ink-secondary ml-1.5">
                    {activeChartTab === "cashflow"
                      ? "avg spend"
                      : activeChartTab === "assets"
                      ? "net"
                      : "/100"}
                  </span>
                </div>
              </div>
            </div>

            {/* TAB 1: Rounded Vertical Pill Bar Chart (Exact Reference Aesthetic) */}
            {activeChartTab === "cashflow" && (
              <div>
                <div className="grid grid-cols-7 gap-2.5 sm:gap-4 items-end pt-2">
                  {cashData.map((day, idx) => {
                    const expensePct = maxCash > 0 ? Math.max(day.expense > 0 ? 12 : 0, (day.expense / maxCash) * 100) : 0;
                    const incomePct = maxCash > 0 ? Math.max(day.income > 0 ? 12 : 0, (day.income / maxCash) * 100) : 0;
                    const fillPct = Math.max(expensePct, incomePct);
                    const isSelected = day.date === selectedDay.iso;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                        className="flex flex-col items-center gap-2.5 cursor-pointer group focus:outline-none"
                      >
                        <div className="relative w-full max-w-[32px] h-[148px] sm:h-[164px] rounded-[12px] bg-track/75 overflow-hidden flex items-end p-0">
                          <div
                            style={{ height: `${fillPct}%` }}
                            className={`w-full rounded-[12px] transition-all duration-300 ${
                              isSelected || hoveredIdx === idx ? "bg-ink" : "bg-ink/90 group-hover:bg-ink"
                            }`}
                          />
                        </div>
                        <span
                          className={`text-[12px] tabular-nums ${
                            isSelected ? "font-semibold text-ink" : "text-ink-secondary"
                          }`}
                        >
                          {day.label.slice(0, 3)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 pt-3 border-t border-divider flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-secondary">
                  {hoveredIdx !== null ? (
                    <span className="text-ink font-medium tabular-nums">
                      {cashData[hoveredIdx].label}: In {formatMoney(cashData[hoveredIdx].income, primaryCurrency)} · Out{" "}
                      {formatMoney(cashData[hoveredIdx].expense, primaryCurrency)}
                    </span>
                  ) : (
                    <span>
                      Savings rate{" "}
                      <strong className="text-ink font-semibold tabular-nums">
                        {financialStats.savingsRate}%
                      </strong>{" "}
                      · {transactions.length} records
                    </span>
                  )}
                  <button
                    onClick={() => onNavigate("ledger")}
                    className="text-ink font-medium hover:underline cursor-pointer"
                  >
                    View ledger
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: Net Worth Capsule Bar Chart */}
            {activeChartTab === "assets" && (
              <div>
                {nwSeries.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-[14px] text-ink-secondary">
                      No net worth snapshots recorded yet.
                    </p>
                    <button
                      onClick={() => onNavigate("networth")}
                      className="os-btn-primary px-5 py-2.5 text-[13px] font-medium cursor-pointer"
                    >
                      Add First Snapshot
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-7 gap-2.5 sm:gap-4 items-end pt-2">
                    {nwSeries.map((item, idx) => {
                      const pct = Math.max(12, (Math.max(0, item.val) / maxNw) * 100);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                          className="flex flex-col items-center gap-2.5 cursor-pointer group"
                          title={`${item.label}: ${formatMoney(item.val, primaryCurrency)}`}
                        >
                          <div className="relative w-full max-w-[32px] h-[148px] sm:h-[164px] rounded-[12px] bg-track/75 overflow-hidden flex items-end">
                            <div
                              style={{ height: `${pct}%` }}
                              className="w-full rounded-[12px] bg-ink transition-all duration-300"
                            />
                          </div>
                          <span className="text-[11px] text-ink-secondary truncate max-w-full">
                            {item.label.split(" ")[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: 30-Day Habit Consistency Grid */}
            {activeChartTab === "discipline" && (
              <div className="space-y-4">
                <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
                  {disciplineBlocks.map((day, idx) => {
                    const bg =
                      day.lifeScore >= 80
                        ? "bg-ink text-card"
                        : day.lifeScore >= 50
                        ? "bg-ink/55 text-card"
                        : day.lifeScore > 0
                        ? "bg-track text-ink"
                        : "bg-card/55 text-ink-muted";

                    return (
                      <div
                        key={idx}
                        title={`${day.date}: ${day.lifeScore}/100`}
                        className={`aspect-square rounded-[12px] flex flex-col items-center justify-center tabular-nums transition-transform hover:scale-105 ${bg}`}
                      >
                        <span className="text-[11px] font-semibold leading-none">
                          {day.lifeScore || "–"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[12px] text-ink-secondary pt-1">
                  <span>Last 30 days · Consistency {lifeStats.consistencyScore}%</span>
                  <button
                    onClick={() => onNavigate("lifeos")}
                    className="text-ink font-medium hover:underline cursor-pointer"
                  >
                    Log today
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 4-Tile Compact Sage Metric Grid (Exact Reference Water / Calories Aesthetic) */}
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => onNavigate("ledger")}
              className="os-card-sage p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[132px]"
            >
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <DollarSign size={16} strokeWidth={2.2} />
                <span>Liquid Cash</span>
              </div>
              <div className="mt-5">
                <span className="text-[26px] sm:text-[30px] font-medium tracking-[-0.03em] text-ink tabular-nums leading-none">
                  {formatMoney(financialStats.cashAndBanks, primaryCurrency)}
                </span>
              </div>
            </button>

            <button
              onClick={() => onNavigate("networth")}
              className="os-card-sage p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[132px]"
            >
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <TrendingUp size={16} strokeWidth={2.2} />
                <span>Investments</span>
              </div>
              <div className="mt-5">
                <span className="text-[26px] sm:text-[30px] font-medium tracking-[-0.03em] text-ink tabular-nums leading-none">
                  {formatMoney(financialStats.investments, primaryCurrency)}
                </span>
              </div>
            </button>

            <button
              onClick={() => onNavigate("lifeos")}
              className="os-card-sage p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[132px]"
            >
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <Heart size={16} strokeWidth={2.2} />
                <span>Life Score</span>
              </div>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="text-[28px] sm:text-[32px] font-medium tracking-[-0.03em] text-ink tabular-nums leading-none">
                  {lifeStats.overallLifeScore}/100
                </span>
                <span className="text-[12px] text-ink-secondary">avg</span>
              </div>
            </button>

            <button
              onClick={() => onNavigate("businessos")}
              className="os-card-sage p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[132px]"
            >
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <Building2 size={16} strokeWidth={2.2} />
                <span>Runway</span>
              </div>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="text-[28px] sm:text-[32px] font-medium tracking-[-0.03em] text-ink tabular-nums leading-none">
                  {businessStats.runway}
                </span>
                <span className="text-[12px] text-ink-secondary">months</span>
              </div>
            </button>
          </div>

          {/* Pure White Spotlight Card — Exact "New Prescription" Card from Reference */}
          <button
            onClick={() => onNavigate("ai")}
            className="os-card-white w-full p-6 text-left flex items-start justify-between gap-4 hover:shadow-md transition-shadow cursor-pointer group"
          >
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2.5">
                <Sparkles size={19} strokeWidth={2} className="text-ink shrink-0" />
                <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">
                  {latestBriefing ? "AI CFO Briefing" : "AI CFO Advisor"}
                </h2>
              </div>
              <p className="text-[14px] leading-relaxed text-ink-secondary max-w-md line-clamp-2">
                {latestBriefing
                  ? `${briefingScore ? `Score ${briefingScore}/100 · ` : ""}${latestBriefing.answer.replace(/[#*]/g, "").slice(0, 120)}…`
                  : "Run a financial health audit, test a spending decision, or project your 5-year net worth."}
              </p>
            </div>
            <div className="os-btn-circle w-11 h-11 shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
              <ArrowUpRight size={19} strokeWidth={2} />
            </div>
          </button>
        </div>

        {/* RIGHT COLUMN (5 cols): Net Worth Card + Daily Briefing Checklist + Recent List + OKRs */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pure White Net Worth Summary Card (Matches Reference "Upcoming" Pure White Hero Card) */}
          <section className="os-card-white p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink-secondary">
                <Wallet size={16} />
                <span>Total Net Worth</span>
              </div>
              <div
                className="inline-flex items-center gap-0.5 p-0.5 rounded-[12px] bg-sage-soft"
                role="group"
                aria-label="Display currency"
              >
                {SUPPORTED_CURRENCIES.map((cur) => (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => setSystemCurrencies(cur.code, cur.code)}
                    className={`px-2.5 py-1 rounded-[9px] text-[11px] font-semibold transition-all cursor-pointer ${
                      primaryCurrency === cur.code
                        ? "bg-nav text-white shadow-xs"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {cur.code}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[36px] sm:text-[40px] font-semibold tracking-[-0.035em] leading-none text-ink tabular-nums">
                {formatMoney(financialStats.netWorth, primaryCurrency)}
              </div>
              <p className="text-[13px] text-ink-secondary mt-2">
                Liabilities: {formatMoney(financialStats.liabilities, primaryCurrency)} · Buffer:{" "}
                {formatMoney(financialStats.remainingBudget, primaryCurrency)}
              </p>
            </div>

            {/* Clean monochrome allocation bar */}
            <div className="space-y-2.5 pt-1">
              <div className="w-full h-3 rounded-full bg-sage overflow-hidden flex gap-0.5">
                {cashPercent > 0 && (
                  <div
                    style={{ width: `${cashPercent}%` }}
                    className="h-full bg-ink rounded-full transition-all duration-300"
                    title={`Cash ${cashPercent}%`}
                  />
                )}
                {investPercent > 0 && (
                  <div
                    style={{ width: `${investPercent}%` }}
                    className="h-full bg-track rounded-full transition-all duration-300"
                    title={`Investments ${investPercent}%`}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[12px] text-ink-secondary tabular-nums">
                <span>Cash {cashPercent}%</span>
                <span>Investments {investPercent}%</span>
              </div>
            </div>

            {/* 1-tap Quick Add Income / Expense actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => openQuickAdd("income")}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-[16px] bg-sage-soft hover:bg-sage text-ink text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <ArrowDownLeft size={15} />
                <span>Add Income</span>
              </button>
              <button
                type="button"
                onClick={() => openQuickAdd("expense")}
                className="os-btn-primary flex items-center justify-center gap-1.5 py-2.5 px-3 text-[13px] font-semibold cursor-pointer"
              >
                <ArrowUpRight size={15} />
                <span>Add Expense</span>
              </button>
            </div>
          </section>

          {/* Daily Briefing & Checklist Card */}
          <section className="os-card-sage-soft p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[15px] font-medium text-ink">
                <Calendar size={16} />
                <span>Today's Focus</span>
              </div>
              <span className="text-[12px] text-ink-secondary tabular-nums">
                {todoList.filter((t) => t.checked).length}/{todoList.length}
              </span>
            </div>

            <p className="text-[13px] leading-relaxed text-ink-secondary">
              Study average is <strong className="text-ink font-semibold tabular-nums">{lifeStats.avgStudy} hrs/day</strong> with{" "}
              <strong className="text-ink font-semibold tabular-nums">{lifeStats.consistencyScore}%</strong> habit consistency.
            </p>

            <div className="space-y-2.5 pt-1">
              {todoList.map((todo) => (
                <button
                  key={todo.id}
                  type="button"
                  onClick={() => toggleTodo(todo.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-[16px] bg-card/85 hover:bg-card text-left transition-colors cursor-pointer min-h-[46px]"
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      todo.checked ? "bg-ink text-card" : "border border-track bg-transparent"
                    }`}
                  >
                    {todo.checked && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span
                    className={`text-[13px] leading-snug ${
                      todo.checked ? "line-through text-ink-muted" : "text-ink font-medium"
                    }`}
                  >
                    {todo.text}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Recent Activity Feed (Exact Reference "Recent" Stacked Rows) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">Recent</h2>
              <button
                onClick={() => onNavigate("ledger")}
                className="text-[13px] text-ink-secondary hover:text-ink cursor-pointer transition-colors"
              >
                View all
              </button>
            </div>

            {combinedActivities.length === 0 ? (
              <div className="os-card-sage-soft p-6 text-center space-y-2">
                <p className="text-[14px] font-medium text-ink">No activity yet</p>
                <p className="text-[13px] text-ink-secondary">
                  Add a transaction, life log, or business update to see your timeline.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {combinedActivities.map((act) => (
                  <div
                    key={act.id}
                    onClick={() =>
                      onNavigate(
                        act.type === "transaction"
                          ? "ledger"
                          : act.type === "life"
                          ? "lifeos"
                          : "businessos"
                      )
                    }
                    className="os-row-sage px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-card flex items-center justify-center text-ink shrink-0">
                        {act.type === "transaction" ? (
                          <DollarSign size={15} />
                        ) : act.type === "life" ? (
                          <Heart size={15} />
                        ) : (
                          <Building2 size={15} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium text-ink truncate">{act.title}</div>
                        <div className="text-[12px] text-ink-secondary truncate">{act.subtitle}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {act.valText && (
                        <div
                          className={`text-[13px] font-semibold tabular-nums ${
                            act.isPositive === true
                              ? "text-positive"
                              : act.isPositive === false
                              ? "text-negative"
                              : "text-ink"
                          }`}
                        >
                          {act.valText}
                        </div>
                      )}
                      <div className="text-[11px] text-ink-muted tabular-nums">
                        {act.date || "Today"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active OKRs / Goals Card */}
          <section className="os-card-sage-soft p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <Target size={16} />
                <span>Objectives</span>
              </div>
              <button
                onClick={() => onNavigate("businessos")}
                className="text-[12px] text-ink-secondary hover:text-ink cursor-pointer"
              >
                Edit
              </button>
            </div>
            <p className="text-[13px] leading-relaxed text-ink-secondary">
              {businessStats.kpis
                ? businessStats.kpis
                : "No active business milestones recorded yet. Add your monthly KPIs in Business OS."}
            </p>
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[12px] text-ink-secondary tabular-nums">
                <span>Habit Consistency</span>
                <span className="font-semibold text-ink">{lifeStats.consistencyScore}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-track/70 overflow-hidden">
                <div
                  style={{ width: `${lifeStats.consistencyScore}%` }}
                  className="h-full bg-ink rounded-full transition-all duration-300"
                />
              </div>
            </div>
          </section>
        </div>
      </div>

      <QuickAddTransactionModal
        isOpen={quickAddOpen}
        initialType={quickAddType}
        onClose={() => setQuickAddOpen(false)}
        onSaved={(tx) => {
          setQuickToast(
            `${tx.type === "income" ? "Income" : "Expense"} saved (${formatMoney(
              tx.originalAmount ?? tx.amount,
              tx.originalCurrency || primaryCurrency
            )})`
          );
          setTimeout(() => setQuickToast(null), 3000);
        }}
      />
    </div>
  );
}
