/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import {
  DollarSign,
  TrendingUp,
  Building2,
  ArrowUpRight,
  Bot,
  Sun,
  Moon,
  Activity,
  Target,
  Wallet,
  Plus,
  Menu,
  ArrowDownLeft,
  CheckCircle2,
  Briefcase,
  Banknote,
  Landmark,
  Smartphone,
  Heart,
  MapPin,
  PiggyBank,
} from "lucide-react";
import {
  FinancialTransaction,
  AssetLiabilityEntry,
  BusinessLog,
  AIDecisionLog,
  ReserveEntry,
  CustomReserve,
  CustomReserveEntry,
} from "../types";
import { useCurrency } from "../context/CurrencyContext";
import { formatMoney, convertAmount, SUPPORTED_CURRENCIES } from "../utils/currency";
import {
  BusinessDefinition,
  BusinessLogoBadge,
  subscribeBusinesses,
} from "../config/businesses";
import QuickAddTransactionModal from "./QuickAddTransactionModal";
import LiveLocalClock from "./LiveLocalClock";

interface DashboardProps {
  financialStats: {
    cashAndBanks: number;
    handCash?: number;
    bankAccounts?: number;
    mobileBanking?: number;
    mobileBankingApps?: {
      id: string;
      name: string;
      amount: number;
      originalBalance: number;
      currency: string;
    }[];
    txAdjustment?: number;
    investments: number;
    receivables: number;
    liabilities: number;
    netWorth: number;
    savingsRate: number;
    remainingBudget: number;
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
  businessLogs: BusinessLog[];
  aiDecisions: AIDecisionLog[];
  reserveEntries?: ReserveEntry[];
  customReserves?: CustomReserve[];
  customReserveEntries?: CustomReserveEntry[];
  onNavigate: (tab: string) => void;
  theme?: "light" | "midnight";
  onToggleTheme?: () => void;
  onOpenMenu?: () => void;
}

export default function Dashboard({
  financialStats,
  businessStats,
  transactions,
  netWorthEntries,
  businessLogs,
  aiDecisions,
  reserveEntries = [],
  customReserves = [],
  customReserveEntries = [],
  onNavigate,
  theme = "light",
  onToggleTheme,
  onOpenMenu,
}: DashboardProps) {
  const { primaryCurrency, rates, setSystemCurrencies } = useCurrency();
  const [activeChartTab, setActiveChartTab] = useState<"cashflow" | "assets" | "business">("cashflow");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [selectedDateOffset, setSelectedDateOffset] = useState(0); // 0 = today
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<"income" | "expense">("expense");
  const [quickToast, setQuickToast] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<BusinessDefinition[]>([]);

  useEffect(() => {
    const unsub = subscribeBusinesses(setBusinesses);
    return () => unsub();
  }, []);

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

  const getBizDisplayAmount = (b: BusinessLog, field: "revenue" | "profit" | "burnRate") => {
    const origAmt = b.originalAmounts?.[field];
    const origCur = b.originalCurrencies?.[field];
    if (origAmt !== undefined && origCur) {
      return convertAmount(origAmt, origCur, primaryCurrency, rates);
    }
    return b[field] || 0;
  };

  // Portfolio status label
  const statusLabel =
    financialStats.netWorth > 100000
      ? "High Growth"
      : financialStats.netWorth > 25000
      ? "Steady Compounding"
      : "Building Base";

  // 7-day calendar strip (shows middle 5 days matching reference layout)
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

  // Aggregate last 7 days for cashflow capsule bar chart (live-converted)
  const cashData = useMemo(() => {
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
  }, [transactions, primaryCurrency, rates]);

  const maxCash = Math.max(...cashData.map((d) => Math.max(d.income, d.expense)), 1);
  const avgDailySpend =
    cashData.reduce((s, d) => s + d.expense, 0) / Math.max(1, cashData.length);

  // Net worth series (live-converted to active display currency)
  const getSnapshotNetWorth = (s: AssetLiabilityEntry) => {
    const fieldVal = (field: keyof NonNullable<AssetLiabilityEntry["originalAmounts"]>) => {
      const origAmt = s.originalAmounts?.[field];
      const origCur = s.originalCurrencies?.[field];
      if (origAmt !== undefined && origCur) {
        return convertAmount(origAmt, origCur, primaryCurrency, rates);
      }
      const raw = s[field];
      return typeof raw === "number" ? raw : 0;
    };
    const mobileVal = s.mobileBankingApps?.length
      ? s.mobileBankingApps.reduce(
          (sum, app) =>
            sum +
            convertAmount(
              app.balance || 0,
              app.currency || primaryCurrency,
              primaryCurrency,
              rates
            ),
          0
        )
      : fieldVal("mobileBanking");

    const assets =
      fieldVal("cash") +
      fieldVal("bankAccounts") +
      mobileVal +
      fieldVal("investments") +
      fieldVal("crypto") +
      fieldVal("realEstate") +
      fieldVal("businessEquity") +
      fieldVal("receivables");
    return assets - fieldVal("liabilities");
  };

  const nwSeries = useMemo(
    () =>
      [...netWorthEntries]
        .filter((entry) => entry.date)
        .slice(0, 7)
        .reverse()
        .map((s) => {
          const d = new Date(s.date + "T00:00:00");
          return {
            label: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
            val: getSnapshotNetWorth(s),
          };
        }),
    [netWorthEntries, primaryCurrency, rates]
  );
  const maxNw = Math.max(...nwSeries.map((n) => Math.abs(n.val)), 1);

  // Business MRR series (aggregated per month across all businesses, live-converted)
  const bizSeries = useMemo(() => {
    const bizMonthlyMap = new Map<string, { revenue: number; profit: number }>();
    businessLogs.forEach((b) => {
      if (!b.date) return;
      const prev = bizMonthlyMap.get(b.date) || { revenue: 0, profit: 0 };
      bizMonthlyMap.set(b.date, {
        revenue: prev.revenue + getBizDisplayAmount(b, "revenue"),
        profit: prev.profit + getBizDisplayAmount(b, "profit"),
      });
    });
    return Array.from(bizMonthlyMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 7)
      .reverse()
      .map(([date, totals]) => ({
        label: date.slice(5) || date,
        date,
        revenue: totals.revenue,
        profit: totals.profit,
      }));
  }, [businessLogs, primaryCurrency, rates]);
  const maxBiz = Math.max(...bizSeries.map((b) => Math.max(b.revenue, Math.abs(b.profit))), 1);

  // Per-business latest snapshot for compact logo strip below
  const businessCards = useMemo(() => {
    const latestMap = new Map<string, BusinessLog>();
    businessLogs.forEach((log) => {
      const key = log.businessId || businesses[0]?.id || "__default__";
      const existing = latestMap.get(key);
      if (
        !existing ||
        log.date > existing.date ||
        (log.date === existing.date && (log.updatedAt || "") > (existing.updatedAt || ""))
      ) {
        latestMap.set(key, log);
      }
    });

    return businesses.map((biz) => {
      const latest = latestMap.get(biz.id) || null;
      return {
        biz,
        latest,
        rev: latest ? getBizDisplayAmount(latest, "revenue") : 0,
        profit: latest ? getBizDisplayAmount(latest, "profit") : 0,
        clients: latest?.customers || 0,
        runway: latest?.runway || 0,
      };
    });
  }, [businesses, businessLogs, primaryCurrency, rates]);

  // Custom Reserves summary
  const customReserveSummary = useMemo(() => {
    const balanceById = new Map<string, number>();
    customReserveEntries.forEach((entry) => {
      const val =
        entry.originalAmount !== undefined && entry.originalCurrency
          ? convertAmount(entry.originalAmount, entry.originalCurrency, primaryCurrency, rates)
          : entry.amount || 0;
      const signed = entry.type === "deposit" ? val : -val;
      balanceById.set(entry.reserveId, (balanceById.get(entry.reserveId) || 0) + signed);
    });

    const items = customReserves.map((res) => {
      const balance = balanceById.get(res.id) || 0;
      const goal =
        res.targetAmount && res.targetAmount > 0
          ? convertAmount(
              res.targetAmount,
              res.targetCurrency || primaryCurrency,
              primaryCurrency,
              rates
            )
          : 0;
      const pct = goal > 0 ? Math.min(100, Math.max(0, Math.round((balance / goal) * 100))) : 0;
      return { res, balance, goal, pct };
    });

    return {
      items,
      total: items.reduce((s, i) => s + i.balance, 0),
      count: customReserves.length,
    };
  }, [customReserves, customReserveEntries, primaryCurrency, rates]);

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
      ? Math.min(
          100 - cashPercent,
          Math.round((financialStats.investments / totalPositiveAssets) * 100)
        )
      : 0;

  // Chronological financial & business activity feed
  const combinedActivities = useMemo(() => {
    const items: {
      id: string;
      type: "transaction" | "business";
      date: string;
      title: string;
      subtitle: string;
      valText?: string;
      isPositive?: boolean;
    }[] = [];

    transactions.slice(0, 5).forEach((t) => {
      items.push({
        id: `t-${t.id}`,
        type: "transaction",
        date: t.date || "",
        title: t.description || t.notes || t.category || "Transaction",
        subtitle: t.category || "General",
        valText: `${t.type === "income" ? "+" : "-"}${formatMoney(
          getTxDisplayAmount(t),
          primaryCurrency
        )}`,
        isPositive: t.type === "income",
      });
    });

    businessLogs.slice(0, 4).forEach((b) => {
      const displayProfit = getBizDisplayAmount(b, "profit");
      items.push({
        id: `b-${b.id}`,
        type: "business",
        date: b.date || "",
        title: `${b.businessName || "Business"} · ${b.runway} mo runway`,
        subtitle: b.kpis
          ? b.kpis.slice(0, 42) + (b.kpis.length > 42 ? "…" : "")
          : `${b.customers} active clients`,
        valText: formatMoney(displayProfit, primaryCurrency),
        isPositive: displayProfit >= 0,
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  }, [transactions, businessLogs, primaryCurrency, rates]);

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

  // Reserved for only Ahana live summary (untouched logic)
  const ahanaSummary = useMemo(() => {
    let balance = 0;
    const catTotals = new Map<string, { name: string; net: number }>();
    const locTotals = new Map<string, { name: string; net: number }>();

    reserveEntries.forEach((entry) => {
      const val =
        entry.originalAmount !== undefined && entry.originalCurrency
          ? convertAmount(entry.originalAmount, entry.originalCurrency, primaryCurrency, rates)
          : entry.amount || 0;
      const signed = entry.type === "deposit" ? val : -val;
      balance += signed;

      const catName = (entry.category || "Future & Savings").trim();
      const catKey = catName.toLowerCase();
      const prevCat = catTotals.get(catKey) || { name: catName, net: 0 };
      prevCat.net += signed;
      catTotals.set(catKey, prevCat);

      const locName = (entry.location || "Unspecified").trim();
      const locKey = locName.toLowerCase();
      const prevLoc = locTotals.get(locKey) || { name: locName, net: 0 };
      prevLoc.net += signed;
      locTotals.set(locKey, prevLoc);
    });

    const topCategories = Array.from(catTotals.values())
      .filter((c) => c.net > 0)
      .sort((a, b) => b.net - a.net)
      .slice(0, 3);
    const topLocations = Array.from(locTotals.values())
      .filter((l) => l.net > 0)
      .sort((a, b) => b.net - a.net)
      .slice(0, 3);

    return {
      balance,
      count: reserveEntries.length,
      topCategories,
      topLocations,
    };
  }, [reserveEntries, primaryCurrency, rates]);

  const selectedDay = weekDays.find((d) => d.offset === selectedDateOffset) || weekDays[3];

  return (
    <div className="space-y-6 lg:space-y-7 text-ink pb-6">
      {/* 1. Brand & Profile Top Header */}
      <header className="flex items-center justify-between gap-3 sm:gap-4 pt-1">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open navigation menu"
              className="lg:hidden w-11 h-11 rounded-full bg-nav text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[var(--shadow-soft)]"
            >
              <Menu size={19} strokeWidth={2} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              window.scrollTo({ top: 0, behavior: "smooth" });
              onNavigate("dashboard");
            }}
            aria-label="Go to Overview"
            title="Overview"
            className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left cursor-pointer rounded-2xl pr-2 py-0.5 transition-opacity hover:opacity-80"
          >
            <img
              src={theme === "midnight" ? "/logo-light.png" : "/logo-dark.png"}
              alt="Nihab's Portal logo"
              className="w-10 h-10 sm:w-11 sm:h-11 object-contain bg-transparent shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-[16px] font-bold text-ink tracking-[-0.02em] truncate">
                Nihab Al Mahjabin
              </div>
              <LiveLocalClock prefix={statusLabel} />
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="lg:hidden w-11 h-11 rounded-full bg-sage flex items-center justify-center text-ink hover:bg-sage-hover transition-colors cursor-pointer"
            >
              {theme === "light" ? (
                <Moon size={18} strokeWidth={1.9} />
              ) : (
                <Sun size={18} strokeWidth={1.9} />
              )}
            </button>
          )}
          <button
            type="button"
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

      {/* 2. Confident Portfolio Headline + 5-Day Date Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <h1 className="font-display text-[clamp(1.9rem,5.8vw,2.85rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink max-w-xl [text-wrap:balance]">
          Your wealth and ventures, clearly organized
        </h1>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
          {weekDays.slice(1, 6).map((day) => {
            const active = day.offset === selectedDateOffset;
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => setSelectedDateOffset(day.offset)}
                className={`min-w-[52px] sm:min-w-[56px] py-2.5 px-2.5 rounded-[18px] flex flex-col items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
                  active
                    ? "bg-card text-ink shadow-[var(--shadow-card)]"
                    : "bg-sage text-ink-secondary hover:bg-sage-hover"
                }`}
              >
                <span
                  className={`text-[15px] sm:text-[16px] leading-none tabular-nums ${
                    active ? "font-semibold text-ink" : "font-medium text-ink"
                  }`}
                >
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
        {/* LEFT COLUMN (7 cols): Rounded Capsule Bar Chart + 6-Tile Account Grid + AI CFO Briefing + Business Logos */}
        <div className="lg:col-span-7 space-y-5">
          {/* Signature Muted-Sage Activity Bar Chart Card */}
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
                      : "Business MRR"}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 mt-3 p-1 rounded-[14px] bg-black/5 dark:bg-white/8">
                  {[
                    { id: "cashflow", label: "Cashflow" },
                    { id: "assets", label: "Wealth" },
                    { id: "business", label: "Business" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveChartTab(tab.id as "cashflow" | "assets" | "business");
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

              <div className="text-left sm:text-right min-w-0">
                <div className="os-kpi text-[clamp(1.5rem,4.8vw,2.2rem)] text-ink break-words">
                  {activeChartTab === "cashflow"
                    ? formatMoney(avgDailySpend, primaryCurrency)
                    : activeChartTab === "assets"
                    ? formatMoney(financialStats.netWorth, primaryCurrency)
                    : formatMoney(businessStats.revenue, primaryCurrency)}
                  <span className="text-[12px] font-normal text-ink-secondary ml-1.5 whitespace-nowrap">
                    {activeChartTab === "cashflow"
                      ? "avg spend"
                      : activeChartTab === "assets"
                      ? "net"
                      : "MRR"}
                  </span>
                </div>
              </div>
            </div>

            {/* TAB 1: Rounded Vertical Capsule Bar Chart */}
            {activeChartTab === "cashflow" && (
              <div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-3.5 md:gap-4 items-end pt-2">
                  {cashData.map((day, idx) => {
                    const expensePct =
                      maxCash > 0
                        ? Math.max(day.expense > 0 ? 12 : 0, (day.expense / maxCash) * 100)
                        : 0;
                    const incomePct =
                      maxCash > 0
                        ? Math.max(day.income > 0 ? 12 : 0, (day.income / maxCash) * 100)
                        : 0;
                    const fillPct = Math.max(expensePct, incomePct);
                    const isSelected = day.date === selectedDay.iso;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                        className="flex flex-col items-center gap-2 cursor-pointer group focus:outline-none min-w-0"
                      >
                        <div className="relative w-full max-w-[32px] h-[120px] sm:h-[156px] lg:h-[172px] rounded-[12px] bg-track/75 overflow-hidden flex items-end p-0">
                          <div
                            style={{ height: `${fillPct}%` }}
                            className={`w-full rounded-[12px] transition-all duration-300 ${
                              isSelected || hoveredIdx === idx
                                ? "bg-ink"
                                : "bg-ink/90 group-hover:bg-ink"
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
                  {hoveredIdx !== null && cashData[hoveredIdx] ? (
                    <span className="text-ink font-medium tabular-nums">
                      {cashData[hoveredIdx].label}: In{" "}
                      {formatMoney(cashData[hoveredIdx].income, primaryCurrency)} · Out{" "}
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
                    type="button"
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
                      type="button"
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
                          <div className="relative w-full max-w-[32px] h-[120px] sm:h-[156px] lg:h-[172px] rounded-[12px] bg-track/75 overflow-hidden flex items-end">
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

            {/* TAB 3: Business Revenue Capsule Bar Chart */}
            {activeChartTab === "business" && (
              <div>
                {bizSeries.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-[14px] text-ink-secondary">
                      No monthly business performance snapshots yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate("businessos")}
                      className="os-btn-primary px-5 py-2.5 text-[13px] font-medium cursor-pointer"
                    >
                      Log Business Month
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end pt-2">
                      {bizSeries.map((item, idx) => {
                        const pct = Math.max(12, (Math.max(0, item.revenue) / maxBiz) * 100);
                        return (
                          <button
                            key={item.date}
                            type="button"
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                            className="flex flex-col items-center gap-2 cursor-pointer group min-w-0"
                            title={`${item.date}: Rev ${formatMoney(item.revenue, primaryCurrency)}`}
                          >
                            <div className="relative w-full max-w-[32px] h-[120px] sm:h-[156px] lg:h-[172px] rounded-[12px] bg-track/75 overflow-hidden flex items-end">
                              <div
                                style={{ height: `${pct}%` }}
                                className="w-full rounded-[12px] bg-ink transition-all duration-300"
                              />
                            </div>
                            <span className="text-[11px] text-ink-secondary truncate max-w-full tabular-nums">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-4 pt-3 border-t border-divider flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-secondary">
                      {hoveredIdx !== null && bizSeries[hoveredIdx] ? (
                        <span className="text-ink font-medium tabular-nums">
                          {bizSeries[hoveredIdx].date}: Rev{" "}
                          {formatMoney(bizSeries[hoveredIdx].revenue, primaryCurrency)} · Profit{" "}
                          {formatMoney(bizSeries[hoveredIdx].profit, primaryCurrency)}
                        </span>
                      ) : (
                        <span>
                          Active clients{" "}
                          <strong className="text-ink font-semibold tabular-nums">
                            {businessStats.customers}
                          </strong>{" "}
                          · Profit {formatMoney(businessStats.profit, primaryCurrency)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate("businessos")}
                        className="text-ink font-medium hover:underline cursor-pointer"
                      >
                        Open Business OS
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 6-Tile Separate Account & Portfolio Metric Grid (Exact Reference Layout) */}
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={() => onNavigate("networth")}
              className="os-card-sage p-4 sm:p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[120px] sm:min-h-[132px] min-w-0 overflow-hidden"
            >
              <div className="flex items-center gap-2 text-[13px] sm:text-[13.5px] font-medium text-ink">
                <Banknote size={16} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Cash</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="os-kpi text-[clamp(1.15rem,3.4vw,1.6rem)] text-ink break-words block">
                  {formatMoney(financialStats.handCash ?? 0, primaryCurrency)}
                </span>
                <span className="text-[11px] text-ink-secondary mt-1 block truncate">
                  Hand cash
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("networth")}
              className="os-card-sage p-4 sm:p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[120px] sm:min-h-[132px] min-w-0 overflow-hidden"
            >
              <div className="flex items-center gap-2 text-[13px] sm:text-[13.5px] font-medium text-ink">
                <Landmark size={16} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Bank Accounts</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="os-kpi text-[clamp(1.15rem,3.4vw,1.6rem)] text-ink break-words block">
                  {formatMoney(financialStats.bankAccounts ?? 0, primaryCurrency)}
                </span>
                <span className="text-[11px] text-ink-secondary mt-1 block truncate">
                  Bank balance
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("networth")}
              className="os-card-sage p-4 sm:p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[120px] sm:min-h-[132px] min-w-0 overflow-hidden min-[420px]:col-span-2 sm:col-span-1"
            >
              <div className="flex items-center gap-2 text-[13px] sm:text-[13.5px] font-medium text-ink">
                <Smartphone size={16} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Mobile Banking</span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="os-kpi text-[clamp(1.15rem,3.4vw,1.6rem)] text-ink break-words block">
                  {formatMoney(financialStats.mobileBanking ?? 0, primaryCurrency)}
                </span>
                {financialStats.mobileBankingApps && financialStats.mobileBankingApps.length > 0 ? (
                  <div className="mt-2 pt-2 border-t border-divider/70 space-y-1">
                    {financialStats.mobileBankingApps.slice(0, 4).map((app) => (
                      <div
                        key={app.id}
                        className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                      >
                        <span className="text-ink-secondary truncate">{app.name}</span>
                        <span className="text-ink font-semibold shrink-0">
                          {formatMoney(app.amount, primaryCurrency)}
                        </span>
                      </div>
                    ))}
                    {financialStats.mobileBankingApps.length > 4 && (
                      <div className="text-[10.5px] text-ink-muted">
                        +{financialStats.mobileBankingApps.length - 4} more apps
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] text-ink-secondary mt-1 block truncate">
                    Tap to customize apps
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("networth")}
              className="os-card-sage p-4 sm:p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[116px] sm:min-h-[124px] min-w-0 overflow-hidden"
            >
              <div className="flex items-center gap-2 text-[13px] sm:text-[13.5px] font-medium text-ink">
                <TrendingUp size={16} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Investments</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="os-kpi text-[clamp(1.15rem,3.4vw,1.6rem)] text-ink break-words block">
                  {formatMoney(financialStats.investments, primaryCurrency)}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("businessos")}
              className="os-card-sage p-4 sm:p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[116px] sm:min-h-[124px] min-w-0 overflow-hidden"
            >
              <div className="flex items-center gap-2 text-[13px] sm:text-[13.5px] font-medium text-ink">
                <Briefcase size={16} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Business MRR</span>
              </div>
              <div className="mt-4 min-w-0">
                <span className="os-kpi text-[clamp(1.15rem,3.4vw,1.6rem)] text-ink break-words block">
                  {formatMoney(businessStats.revenue, primaryCurrency)}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("businessos")}
              className="os-card-sage p-4 sm:p-5 text-left hover:bg-sage-hover transition-colors cursor-pointer flex flex-col justify-between min-h-[116px] sm:min-h-[124px] min-w-0 overflow-hidden min-[420px]:col-span-2 sm:col-span-1"
            >
              <div className="flex items-center gap-2 text-[13px] sm:text-[13.5px] font-medium text-ink">
                <Building2 size={16} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Runway</span>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5 flex-wrap">
                <span className="os-kpi text-[clamp(1.35rem,3.8vw,1.9rem)] text-ink leading-none">
                  {businessStats.runway}
                </span>
                <span className="text-[12px] text-ink-secondary">months</span>
              </div>
            </button>
          </div>

          {/* Pure White Spotlight Card — AI CFO Briefing (uses Bot icon, never Sparkles) */}
          <button
            type="button"
            onClick={() => onNavigate("ai")}
            className="os-card-white w-full p-5 sm:p-6 text-left flex items-start justify-between gap-4 hover:shadow-md transition-shadow cursor-pointer group"
          >
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2.5">
                <Bot size={19} strokeWidth={2} className="text-ink shrink-0" />
                <h2 className="text-[21px] font-bold tracking-[-0.025em] text-ink">
                  {latestBriefing ? "AI CFO Briefing" : "AI CFO Advisor"}
                </h2>
              </div>
              <p className="text-[14px] leading-relaxed text-ink-secondary max-w-md line-clamp-2">
                {latestBriefing
                  ? `${briefingScore ? `Score ${briefingScore}/100 · ` : ""}${latestBriefing.answer
                      .replace(/[#*]/g, "")
                      .slice(0, 120)}…`
                  : "Run a capital health audit, test a business decision, or ask anything in Bangla."}
              </p>
            </div>
            <div className="os-btn-circle w-11 h-11 shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
              <ArrowUpRight size={19} strokeWidth={2} />
            </div>
          </button>

          {/* Compact Business Portfolio Card with Fitted Logos */}
          {businessCards.length > 0 && (
            <section className="os-card-white p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 size={16} strokeWidth={2.2} className="text-ink shrink-0" />
                  <h2 className="text-[16px] font-semibold text-ink truncate">Business Portfolio</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("businessos")}
                  className="text-[12px] text-ink-secondary hover:text-ink cursor-pointer shrink-0"
                >
                  Open
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {businessCards.map(({ biz, latest, rev, profit, clients }) => (
                  <button
                    key={biz.id}
                    type="button"
                    onClick={() => onNavigate("businessos")}
                    className="os-row-sage p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer min-w-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BusinessLogoBadge business={biz} size="md" />
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-ink truncate">
                          {biz.name}
                        </div>
                        <div className="text-[11px] text-ink-secondary truncate tabular-nums">
                          {latest ? `${clients} clients` : "No logs yet"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-[13px] font-bold text-ink">
                        {formatMoney(rev, primaryCurrency)}
                      </div>
                      <div
                        className={`text-[10.5px] font-medium ${
                          profit >= 0 ? "text-positive" : "text-negative"
                        }`}
                      >
                        {formatMoney(profit, primaryCurrency)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): Total Net Worth + Reserved for only Ahana + Recent + Business Objectives + Reserves */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pure White Net Worth Summary Card */}
          <section className="os-card-white p-5 sm:p-6 space-y-5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink-secondary shrink-0">
                <Wallet size={16} />
                <span>Total Net Worth</span>
              </div>
              <div
                className="inline-flex items-center gap-0.5 p-0.5 rounded-[12px] bg-sage-soft shrink-0"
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

            <div className="min-w-0">
              <div className="os-kpi text-[clamp(1.9rem,6.4vw,2.75rem)] text-ink break-words">
                {formatMoney(financialStats.netWorth, primaryCurrency)}
              </div>
              <p className="text-[13px] text-ink-secondary mt-2 break-words tabular-nums">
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
                    title={`Liquid ${cashPercent}%`}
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
                <span>Liquid {cashPercent}%</span>
                <span>Investments {investPercent}%</span>
              </div>
            </div>

            {/* 1-tap Quick Add Income / Expense actions */}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => openQuickAdd("income")}
                className="flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-3 rounded-[16px] bg-sage-soft hover:bg-sage text-ink text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <ArrowDownLeft size={15} />
                <span>Add Income</span>
              </button>
              <button
                type="button"
                onClick={() => openQuickAdd("expense")}
                className="os-btn-primary flex items-center justify-center gap-1.5 min-h-[44px] py-2.5 px-3 text-[13px] font-semibold cursor-pointer"
              >
                <ArrowUpRight size={15} />
                <span>Add Expense</span>
              </button>
            </div>
          </section>

          {/* Dedicated Reserve Card: Reserved for only Ahana (kept untouched) */}
          <section className="os-card-sage p-5 sm:p-6 space-y-4 overflow-hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
                  <Heart size={16} strokeWidth={2.2} className="shrink-0" />
                  <span className="truncate">Reserved for only Ahana</span>
                </div>
                <div className="os-kpi text-[clamp(1.55rem,4.8vw,2.15rem)] text-ink mt-2 break-words">
                  {formatMoney(ahanaSummary.balance, primaryCurrency)}
                </div>
                <p className="text-[12px] text-ink-secondary mt-1">
                  Separate reserve · {ahanaSummary.count}{" "}
                  {ahanaSummary.count === 1 ? "entry" : "entries"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("ahana-reserve")}
                aria-label="Open Reserved for only Ahana"
                title="Open Reserved for only Ahana"
                className="os-btn-circle w-10 h-10 shrink-0 cursor-pointer"
              >
                <ArrowUpRight size={17} strokeWidth={2} />
              </button>
            </div>

            {ahanaSummary.topCategories.length > 0 || ahanaSummary.topLocations.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-divider/70">
                {ahanaSummary.topCategories.length > 0 && (
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-[11px] font-semibold text-ink-muted">Top Categories</div>
                    {ahanaSummary.topCategories.map((c) => (
                      <div
                        key={c.name}
                        className="flex items-center justify-between gap-2 text-[12px] tabular-nums"
                      >
                        <span className="text-ink-secondary truncate">{c.name}</span>
                        <span className="font-semibold text-ink shrink-0">
                          {formatMoney(c.net, primaryCurrency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {ahanaSummary.topLocations.length > 0 && (
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
                      <MapPin size={10} />
                      <span>Stored In</span>
                    </div>
                    {ahanaSummary.topLocations.map((l) => (
                      <div
                        key={l.name}
                        className="flex items-center justify-between gap-2 text-[12px] tabular-nums"
                      >
                        <span className="text-ink-secondary truncate">{l.name}</span>
                        <span className="font-semibold text-ink shrink-0">
                          {formatMoney(l.net, primaryCurrency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[12.5px] text-ink-secondary pt-2 border-t border-divider/70">
                Tap to add cash from any source, set a purpose category, and record where the money is kept.
              </p>
            )}

            <button
              type="button"
              onClick={() => onNavigate("ahana-reserve")}
              className="w-full py-2.5 px-3.5 rounded-[14px] bg-card hover:bg-nav hover:text-white text-ink text-[12.5px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus size={14} strokeWidth={2.4} />
              <span>Manage or Add Cash</span>
            </button>
          </section>

          {/* Recent Activity Feed */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">Recent</h2>
              <button
                type="button"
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
                  Add a transaction or business snapshot to see your portfolio timeline.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {combinedActivities.map((act) => (
                  <div
                    key={act.id}
                    onClick={() =>
                      onNavigate(act.type === "transaction" ? "ledger" : "businessos")
                    }
                    className="os-row-sage px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-card flex items-center justify-center text-ink shrink-0">
                        {act.type === "transaction" ? (
                          <DollarSign size={15} />
                        ) : (
                          <Building2 size={15} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium text-ink truncate">
                          {act.title}
                        </div>
                        <div className="text-[12px] text-ink-secondary truncate">
                          {act.subtitle}
                        </div>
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

          {/* Business Objectives & Savings Rate Card */}
          <section className="os-card-sage-soft p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
                <Target size={16} />
                <span>Business Objectives</span>
              </div>
              <button
                type="button"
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
                <span>Savings Rate</span>
                <span className="font-semibold text-ink">{financialStats.savingsRate}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-track/70 overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, Math.max(0, financialStats.savingsRate))}%` }}
                  className="h-full bg-ink rounded-full transition-all duration-300"
                />
              </div>
            </div>
          </section>

          {/* Compact Custom Reserves Card */}
          <section className="os-card-sage-soft p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[14px] font-medium text-ink min-w-0">
                <PiggyBank size={16} className="shrink-0" />
                <span className="truncate">Reserves</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("reserves")}
                className="text-[12px] text-ink-secondary hover:text-ink cursor-pointer shrink-0"
              >
                {customReserveSummary.count === 0 ? "Create" : "Open"}
              </button>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="os-kpi text-[1.4rem] text-ink">
                {formatMoney(customReserveSummary.total, primaryCurrency)}
              </span>
              <span className="text-[11.5px] text-ink-secondary">
                {customReserveSummary.count === 0
                  ? "No reserves yet"
                  : `${customReserveSummary.count} custom`}
              </span>
            </div>
            {customReserveSummary.items.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-divider/70">
                {customReserveSummary.items.slice(0, 3).map(({ res, balance }) => (
                  <div
                    key={res.id}
                    className="flex items-center justify-between gap-2 text-[12px] tabular-nums"
                  >
                    <span className="text-ink-secondary truncate">{res.name}</span>
                    <span className="font-semibold text-ink shrink-0">
                      {formatMoney(balance, primaryCurrency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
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
