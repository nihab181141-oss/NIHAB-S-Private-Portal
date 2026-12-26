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
  PieChart,
  BarChart3,
  Receipt,
  ChevronRight,
  PiggyBank,
  Scale,
  Clock,
  ArrowLeftRight,
  Coins,
  Compass,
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
import {
  SparklineChart,
  RadialProgressRing,
  GroupedCashflowChart,
  SmoothAreaChart,
  RevenueProfitComboChart,
  AllocationDonutChart,
  HorizontalBarBreakdown,
} from "./DashboardCharts";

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
  const [selectedDateOffset, setSelectedDateOffset] = useState(0);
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

  const statusLabel =
    financialStats.netWorth > 100000
      ? "High Growth"
      : financialStats.netWorth > 25000
      ? "Steady Compounding"
      : "Building Base";

  // 7-day calendar strip
  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const offset = i - 3;
        const d = new Date();
        d.setDate(d.getDate() + offset);
        return {
          offset,
          dayNum: d.getDate(),
          dayName: d.toLocaleDateString(undefined, { weekday: "short" }),
          iso: d.toISOString().split("T")[0],
        };
      }),
    []
  );

  // Last 7 days daily cashflow series (live-converted)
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
    }));
  }, [transactions, primaryCurrency, rates]);

  const total7DayIncome = cashData.reduce((s, d) => s + d.income, 0);
  const total7DayExpense = cashData.reduce((s, d) => s + d.expense, 0);
  const avgDailySpend = total7DayExpense / Math.max(1, cashData.length);

  // All-time income/expense summary for savings ring subtitle
  const allTimeIncome = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "income")
        .reduce((s, t) => s + getTxDisplayAmount(t), 0),
    [transactions, primaryCurrency, rates]
  );
  const allTimeExpense = useMemo(
    () =>
      transactions
        .filter((t) => t.type === "expense")
        .reduce((s, t) => s + getTxDisplayAmount(t), 0),
    [transactions, primaryCurrency, rates]
  );

  // Current calendar month live cashflow metrics
  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const currentMonthLabel = new Date().toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const monthlyStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    transactions.forEach((t) => {
      if (!t.date || !t.date.startsWith(currentMonthKey)) return;
      const amt = getTxDisplayAmount(t);
      if (t.type === "income") {
        income += amt;
        incomeCount += 1;
      } else {
        expense += amt;
        expenseCount += 1;
      }
    });
    const net = income - expense;
    const margin = income > 0 ? Math.round((net / income) * 100) : 0;
    return { income, expense, net, margin, incomeCount, expenseCount };
  }, [transactions, currentMonthKey, primaryCurrency, rates]);

  // Custom Reserves live summary (separate from Reserved for only Ahana)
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

    const total = items.reduce((s, i) => s + i.balance, 0);
    return { items, total, count: customReserves.length };
  }, [customReserves, customReserveEntries, primaryCurrency, rates]);

  // Balance Sheet summary ratios
  const grossAssets =
    Math.max(0, financialStats.handCash ?? 0) +
    Math.max(0, financialStats.bankAccounts ?? 0) +
    Math.max(0, financialStats.mobileBanking ?? 0) +
    Math.max(0, financialStats.investments) +
    Math.max(0, financialStats.receivables);
  const debtToAssetPct =
    grossAssets > 0
      ? Math.min(100, Math.round((Math.max(0, financialStats.liabilities) / grossAssets) * 100))
      : 0;
  const personalRunwayMonths =
    monthlyStats.expense > 0
      ? (Math.max(0, financialStats.cashAndBanks) / monthlyStats.expense).toFixed(1)
      : businessStats.burnRate > 0
      ? (Math.max(0, financialStats.cashAndBanks) / businessStats.burnRate).toFixed(1)
      : businessStats.runway > 0
      ? `${businessStats.runway}`
      : "—";

  // Top expense categories horizontal chart
  const topExpenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    transactions
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        const amt = Math.max(0, getTxDisplayAmount(t));
        const key = (t.category || "General").trim() || "General";
        map.set(key, (map.get(key) || 0) + amt);
        total += amt;
      });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], idx) => ({
        label,
        value,
        pct: total > 0 ? Math.round((value / total) * 100) : 0,
        color:
          idx === 0
            ? "var(--ink-primary)"
            : idx === 1
            ? "var(--accent-positive)"
            : "var(--ink-secondary)",
      }));
  }, [transactions, primaryCurrency, rates]);

  // Net Worth snapshot series (live-converted)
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
        .slice(0, 8)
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

  // Business MRR & Profit monthly series
  const bizSeries = useMemo(() => {
    const map = new Map<string, { revenue: number; profit: number }>();
    businessLogs.forEach((b) => {
      if (!b.date) return;
      const prev = map.get(b.date) || { revenue: 0, profit: 0 };
      map.set(b.date, {
        revenue: prev.revenue + getBizDisplayAmount(b, "revenue"),
        profit: prev.profit + getBizDisplayAmount(b, "profit"),
      });
    });
    return Array.from(map.entries())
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

  // Per-business latest performance list (for logos + revenue bars)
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

    const list = businesses.map((biz) => {
      const latest = latestMap.get(biz.id) || null;
      const rev = latest ? getBizDisplayAmount(latest, "revenue") : 0;
      const profit = latest ? getBizDisplayAmount(latest, "profit") : 0;
      const clients = latest?.customers || 0;
      const runway = latest?.runway || 0;
      return { biz, latest, rev, profit, clients, runway };
    });

    const totalRev = Math.max(
      1,
      list.reduce((s, item) => s + Math.max(0, item.rev), 0)
    );
    return list.map((item) => ({
      ...item,
      sharePct: item.rev > 0 ? Math.round((item.rev / totalRev) * 100) : 0,
    }));
  }, [businesses, businessLogs, primaryCurrency, rates]);

  // Separate Liquid Cash shares
  const handCashVal = Math.max(0, financialStats.handCash ?? 0);
  const bankAccountsVal = Math.max(0, financialStats.bankAccounts ?? 0);
  const mobileBankingVal = Math.max(0, financialStats.mobileBanking ?? 0);
  const baseLiquidTotal = Math.max(1, handCashVal + bankAccountsVal + mobileBankingVal);
  const handCashPct = Math.round((handCashVal / baseLiquidTotal) * 100);
  const bankPct = Math.round((bankAccountsVal / baseLiquidTotal) * 100);
  const mobilePct = Math.round((mobileBankingVal / baseLiquidTotal) * 100);

  // Asset Allocation Donut Slices
  const allocationSlices = useMemo(
    () => [
      {
        id: "cash",
        label: "Hand Cash",
        value: handCashVal,
        color: "#111312",
      },
      {
        id: "bank",
        label: "Bank Accounts",
        value: bankAccountsVal,
        color: "#1b6b4c",
      },
      {
        id: "mfs",
        label: "Mobile Banking",
        value: mobileBankingVal,
        color: "#4a8a70",
      },
      {
        id: "invest",
        label: "Investments",
        value: Math.max(0, financialStats.investments),
        color: "#7f9c92",
      },
      {
        id: "receivables",
        label: "Receivables",
        value: Math.max(0, financialStats.receivables),
        color: "#b7c4bf",
      },
    ],
    [
      handCashVal,
      bankAccountsVal,
      mobileBankingVal,
      financialStats.investments,
      financialStats.receivables,
    ]
  );

  // Chronological activity feed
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

    transactions.slice(0, 6).forEach((t) => {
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
          ? b.kpis.slice(0, 40) + (b.kpis.length > 40 ? "…" : "")
          : `${b.customers} active clients`,
        valText: formatMoney(displayProfit, primaryCurrency),
        isPositive: displayProfit >= 0,
      });
    });

    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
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
    <div className="space-y-5 lg:space-y-6 text-ink pb-8">
      {/* 1. Compact Brand & Actions Header */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open navigation menu"
              className="lg:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-nav text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[var(--shadow-soft)]"
            >
              <Menu size={18} strokeWidth={2} />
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
              className="w-9 h-9 sm:w-10 sm:h-10 object-contain bg-transparent shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-[16px] font-bold text-ink tracking-[-0.02em] truncate leading-tight">
                Nihab Al Mahjabin
              </div>
              <LiveLocalClock prefix={statusLabel} />
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="hidden sm:inline-flex items-center gap-0.5 p-1 rounded-[12px] bg-sage-soft"
            role="group"
            aria-label="Display currency"
          >
            {SUPPORTED_CURRENCIES.map((cur) => (
              <button
                key={cur.code}
                type="button"
                onClick={() => setSystemCurrencies(cur.code, cur.code)}
                className={`px-2.5 py-1 rounded-[9px] text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  primaryCurrency === cur.code
                    ? "bg-nav text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {cur.code}
              </button>
            ))}
          </div>
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="lg:hidden w-10 h-10 rounded-full bg-sage flex items-center justify-center text-ink hover:bg-sage-hover transition-colors cursor-pointer"
            >
              {theme === "light" ? (
                <Moon size={17} strokeWidth={1.9} />
              ) : (
                <Sun size={17} strokeWidth={1.9} />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => openQuickAdd("expense")}
            aria-label="Quick add income or expense"
            className="os-btn-circle w-10 h-10 cursor-pointer"
            title="Quick add income or expense"
          >
            <Plus size={18} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      {quickToast && (
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-positive bg-positive-bg px-3.5 py-2 rounded-2xl">
          <CheckCircle2 size={14} />
          <span>{quickToast}</span>
        </div>
      )}

      {/* 2. Executive Hero Heading & Quick Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.75rem,4.6vw,2.55rem)] font-bold leading-[1.06] tracking-[-0.035em] text-ink [text-wrap:balance]">
            Executive Overview
          </h1>
          <p className="text-[13.5px] sm:text-sm text-ink-secondary mt-1">
            Live portfolio snapshot across cash, banks, mobile apps, reserves & ventures.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Mobile Currency Switcher */}
          <div
            className="inline-flex sm:hidden items-center gap-0.5 p-0.5 rounded-[12px] bg-sage-soft"
            role="group"
            aria-label="Display currency"
          >
            {SUPPORTED_CURRENCIES.map((cur) => (
              <button
                key={cur.code}
                type="button"
                onClick={() => setSystemCurrencies(cur.code, cur.code)}
                className={`px-2.5 py-1.5 rounded-[9px] text-[11px] font-semibold transition-all cursor-pointer ${
                  primaryCurrency === cur.code
                    ? "bg-nav text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {cur.code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd("income")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[14px] bg-sage hover:bg-sage-hover text-ink text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowDownLeft size={14} />
            <span>Add Income</span>
          </button>
          <button
            type="button"
            onClick={() => openQuickAdd("expense")}
            className="os-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <ArrowUpRight size={14} />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* 3. ROW 1: Main Money-Location Cards (At-a-glance exact balance in every place) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4 items-stretch">
        {/* Card 1: Total Net Worth (Hero White) */}
        <button
          type="button"
          onClick={() => onNavigate("networth")}
          className="os-card-white p-5 text-left flex flex-col justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer min-w-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-secondary">
              <Wallet size={15} className="text-ink shrink-0" />
              Total Net Worth
            </span>
            <ChevronRight size={15} className="text-ink-muted shrink-0" />
          </div>
          <div className="min-w-0">
            <div className="os-kpi text-[clamp(1.45rem,3vw,1.95rem)] text-ink break-words">
              {formatMoney(financialStats.netWorth, primaryCurrency)}
            </div>
            <p className="text-[11.5px] text-ink-secondary mt-1.5 tabular-nums truncate">
              Liquid {formatMoney(financialStats.cashAndBanks, primaryCurrency)} · Debt{" "}
              {formatMoney(financialStats.liabilities, primaryCurrency)}
            </p>
          </div>
          {nwSeries.length >= 2 ? (
            <div className="pt-1">
              <SparklineChart
                values={nwSeries.map((n) => n.val)}
                color="var(--ink-primary)"
                height={32}
              />
            </div>
          ) : (
            <div className="w-full h-2 rounded-full bg-sage-soft overflow-hidden flex gap-0.5 mt-1">
              {handCashPct > 0 && (
                <div style={{ width: `${handCashPct}%` }} className="h-full bg-ink rounded-full" />
              )}
              {bankPct > 0 && (
                <div style={{ width: `${bankPct}%` }} className="h-full bg-positive rounded-full" />
              )}
              {mobilePct > 0 && (
                <div
                  style={{ width: `${mobilePct}%` }}
                  className="h-full bg-ink-secondary rounded-full"
                />
              )}
            </div>
          )}
        </button>

        {/* Card 2: Hand Cash */}
        <button
          type="button"
          onClick={() => onNavigate("networth")}
          className="os-card-sage p-5 text-left flex flex-col justify-between gap-3 hover:bg-sage-hover transition-colors cursor-pointer min-w-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Banknote size={15} strokeWidth={2.2} className="shrink-0" />
              Cash (Hand)
            </span>
            <span className="text-[11.5px] font-semibold text-ink-muted tabular-nums shrink-0">
              {handCashPct}%
            </span>
          </div>
          <div className="min-w-0">
            <div className="os-kpi text-[clamp(1.45rem,3vw,1.95rem)] text-ink break-words">
              {formatMoney(financialStats.handCash ?? 0, primaryCurrency)}
            </div>
            <p className="text-[11.5px] text-ink-secondary mt-1.5 truncate">
              Physical cash on hand
            </p>
          </div>
          <div className="w-full h-2 rounded-full bg-track/45 overflow-hidden">
            <div
              style={{ width: `${handCashVal > 0 ? Math.max(4, handCashPct) : 0}%` }}
              className="h-full bg-ink rounded-full transition-all duration-300"
            />
          </div>
        </button>

        {/* Card 3: Bank Accounts */}
        <button
          type="button"
          onClick={() => onNavigate("networth")}
          className="os-card-sage p-5 text-left flex flex-col justify-between gap-3 hover:bg-sage-hover transition-colors cursor-pointer min-w-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Landmark size={15} strokeWidth={2.2} className="shrink-0" />
              Bank Accounts
            </span>
            <span className="text-[11.5px] font-semibold text-ink-muted tabular-nums shrink-0">
              {bankPct}%
            </span>
          </div>
          <div className="min-w-0">
            <div className="os-kpi text-[clamp(1.45rem,3vw,1.95rem)] text-ink break-words">
              {formatMoney(financialStats.bankAccounts ?? 0, primaryCurrency)}
            </div>
            <p className="text-[11.5px] text-ink-secondary mt-1.5 truncate">
              Total bank balance
            </p>
          </div>
          <div className="w-full h-2 rounded-full bg-track/45 overflow-hidden">
            <div
              style={{ width: `${bankAccountsVal > 0 ? Math.max(4, bankPct) : 0}%` }}
              className="h-full bg-positive rounded-full transition-all duration-300"
            />
          </div>
        </button>

        {/* Card 4: Mobile Banking + Individual Apps Breakdown */}
        <button
          type="button"
          onClick={() => onNavigate("networth")}
          className="os-card-sage p-5 text-left flex flex-col justify-between gap-3 hover:bg-sage-hover transition-colors cursor-pointer min-w-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Smartphone size={15} strokeWidth={2.2} className="shrink-0" />
              Mobile Banking
            </span>
            <span className="text-[11.5px] font-semibold text-ink-muted tabular-nums shrink-0">
              {mobilePct}%
            </span>
          </div>
          <div className="min-w-0 w-full">
            <div className="os-kpi text-[clamp(1.45rem,3vw,1.95rem)] text-ink break-words">
              {formatMoney(financialStats.mobileBanking ?? 0, primaryCurrency)}
            </div>
            {financialStats.mobileBankingApps && financialStats.mobileBankingApps.length > 0 ? (
              <div className="mt-2.5 pt-2 border-t border-divider/75 space-y-1">
                {financialStats.mobileBankingApps.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-2 text-[11.5px] tabular-nums"
                  >
                    <span className="text-ink-secondary truncate">{app.name}</span>
                    <span className="text-ink font-semibold shrink-0">
                      {formatMoney(app.amount, primaryCurrency)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11.5px] text-ink-secondary mt-1.5 truncate">
                Tap to add & name apps
              </p>
            )}
          </div>
          <div className="w-full h-2 rounded-full bg-track/45 overflow-hidden">
            <div
              style={{ width: `${mobileBankingVal > 0 ? Math.max(4, mobilePct) : 0}%` }}
              className="h-full bg-ink-secondary rounded-full transition-all duration-300"
            />
          </div>
        </button>
      </div>

      {/* 4. ROW 2: Business MRR + Investments & Savings + Reserved for only Ahana */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-stretch">
        {/* Business MRR (4 cols) */}
        <button
          type="button"
          onClick={() => onNavigate("businessos")}
          className="xl:col-span-4 os-card-white p-5 text-left flex flex-col justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer min-w-0 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-secondary">
              <Briefcase size={15} className="text-ink shrink-0" />
              Business MRR
            </span>
            <ChevronRight size={15} className="text-ink-muted shrink-0" />
          </div>
          <div className="min-w-0">
            <div className="os-kpi text-[clamp(1.4rem,2.8vw,1.85rem)] text-ink break-words">
              {formatMoney(businessStats.revenue, primaryCurrency)}
            </div>
            <p className="text-[12px] text-ink-secondary mt-1.5 tabular-nums truncate">
              Profit {formatMoney(businessStats.profit, primaryCurrency)} · {businessStats.customers}{" "}
              clients · {businessStats.runway} mo runway
            </p>
          </div>
          {bizSeries.length >= 2 && (
            <div className="pt-1">
              <SparklineChart
                values={bizSeries.map((b) => b.revenue)}
                color="var(--accent-positive)"
                height={34}
              />
            </div>
          )}
        </button>

        {/* Investments & Savings Rate (3 cols) */}
        <section className="xl:col-span-3 os-card-white p-5 flex flex-col justify-between gap-4 min-w-0 overflow-hidden">
          <button
            type="button"
            onClick={() => onNavigate("networth")}
            className="text-left min-w-0 cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-secondary">
                <TrendingUp size={15} className="text-ink shrink-0" />
                Investments
              </span>
              <ChevronRight size={14} className="text-ink-muted shrink-0" />
            </div>
            <div className="os-kpi text-[clamp(1.25rem,2.4vw,1.55rem)] text-ink break-words mt-1.5 group-hover:opacity-80 transition-opacity">
              {formatMoney(financialStats.investments, primaryCurrency)}
            </div>
            <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums truncate">
              Receivables {formatMoney(financialStats.receivables, primaryCurrency)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("ledger")}
            className="pt-3.5 border-t border-divider flex items-center justify-between gap-3 text-left cursor-pointer group min-w-0"
          >
            <div className="min-w-0">
              <span className="text-[12px] font-semibold text-ink-secondary block">
                Savings Rate
              </span>
              <p className="text-[11px] text-ink-muted tabular-nums truncate mt-0.5">
                In {formatMoney(allTimeIncome, primaryCurrency)}
              </p>
              <p className="text-[11px] text-ink-muted tabular-nums truncate">
                Out {formatMoney(allTimeExpense, primaryCurrency)}
              </p>
            </div>
            <RadialProgressRing
              percent={financialStats.savingsRate}
              size={54}
              strokeWidth={6}
              color={
                financialStats.savingsRate >= 20
                  ? "var(--accent-positive)"
                  : "var(--ink-primary)"
              }
              label={`${financialStats.savingsRate}%`}
            />
          </button>
        </section>

        {/* Dedicated Reserve Card: Reserved for only Ahana (5 cols — kept untouched) */}
        <section className="md:col-span-2 xl:col-span-5 os-card-sage p-5 flex flex-col justify-between gap-3.5 overflow-hidden min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
                <Heart size={15} strokeWidth={2.2} className="shrink-0" />
                <span className="truncate">Reserved for only Ahana</span>
              </div>
              <div className="os-kpi text-[clamp(1.4rem,3.4vw,1.9rem)] text-ink mt-1.5 break-words">
                {formatMoney(ahanaSummary.balance, primaryCurrency)}
              </div>
              <p className="text-[11.5px] text-ink-secondary mt-0.5">
                Separate reserve · {ahanaSummary.count}{" "}
                {ahanaSummary.count === 1 ? "entry" : "entries"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("ahana-reserve")}
              aria-label="Open Reserved for only Ahana"
              title="Open Reserved for only Ahana"
              className="os-btn-circle w-9 h-9 shrink-0 cursor-pointer"
            >
              <ArrowUpRight size={16} strokeWidth={2} />
            </button>
          </div>

          {ahanaSummary.topCategories.length > 0 || ahanaSummary.topLocations.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-divider/70">
              {ahanaSummary.topCategories.length > 0 && (
                <div className="space-y-1 min-w-0">
                  <div className="text-[10.5px] font-semibold text-ink-muted">Top Categories</div>
                  {ahanaSummary.topCategories.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between gap-2 text-[11.5px] tabular-nums"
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
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-ink-muted">
                    <MapPin size={10} />
                    <span>Stored In</span>
                  </div>
                  {ahanaSummary.topLocations.map((l) => (
                    <div
                      key={l.name}
                      className="flex items-center justify-between gap-2 text-[11.5px] tabular-nums"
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
            <p className="text-[12px] text-ink-secondary pt-2.5 border-t border-divider/70">
              Add cash from any source, set a purpose category, and track where the money is kept.
            </p>
          )}

          <button
            type="button"
            onClick={() => onNavigate("ahana-reserve")}
            className="w-full py-2 px-3.5 rounded-[13px] bg-card hover:bg-nav hover:text-white text-ink text-[12px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus size={14} strokeWidth={2.4} />
            <span>Manage or Add Cash</span>
          </button>
        </section>
      </div>

      {/* 4. ROW 2: Primary Analytics Chart + Asset Allocation Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Multi-Chart Interactive Panel (8 cols) */}
        <section className="xl:col-span-8 os-card-white p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-ink">
                <Activity size={17} strokeWidth={2.2} className="shrink-0" />
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] truncate">
                  {activeChartTab === "cashflow"
                    ? "Cashflow Analytics"
                    : activeChartTab === "assets"
                    ? "Net Worth Trajectory"
                    : "Revenue vs Profit"}
                </h2>
              </div>
              <p className="text-[12.5px] text-ink-secondary mt-0.5 tabular-nums">
                {activeChartTab === "cashflow"
                  ? `7-day In ${formatMoney(total7DayIncome, primaryCurrency)} · Out ${formatMoney(
                      total7DayExpense,
                      primaryCurrency
                    )} · Avg ${formatMoney(avgDailySpend, primaryCurrency)}/day`
                  : activeChartTab === "assets"
                  ? `${netWorthEntries.length} recorded snapshots · Live converted to ${primaryCurrency}`
                  : `${businessStats.runway} mo runway · ${businessStats.customers} active paying clients`}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-[13px] bg-sage-soft self-start sm:self-auto shrink-0 overflow-x-auto max-w-full">
              {[
                { id: "cashflow" as const, label: "Cashflow" },
                { id: "assets" as const, label: "Net Worth" },
                { id: "business" as const, label: "Business" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveChartTab(tab.id)}
                  className={`px-3 py-1.5 rounded-[9px] text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    activeChartTab === tab.id
                      ? "bg-nav text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Viewport */}
          <div className="flex-1 flex flex-col justify-center">
            {activeChartTab === "cashflow" && (
              <div className="space-y-4">
                <GroupedCashflowChart
                  data={cashData}
                  currency={primaryCurrency}
                  selectedDate={selectedDay.iso}
                />
                {/* Interactive 7-day quick focus strip */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-divider flex-wrap">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {weekDays.slice(1, 6).map((day) => {
                      const active = day.offset === selectedDateOffset;
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          onClick={() => setSelectedDateOffset(day.offset)}
                          className={`px-2.5 py-1 rounded-[10px] text-[11.5px] tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? "bg-ink text-card font-semibold"
                              : "bg-sage-soft text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {day.dayName} {day.dayNum}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate("ledger")}
                    className="text-xs font-semibold text-ink hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Open Ledger →
                  </button>
                </div>
              </div>
            )}

            {activeChartTab === "assets" &&
              (nwSeries.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-ink-secondary">
                    No net worth snapshots recorded yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate("networth")}
                    className="os-btn-primary px-5 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Add First Snapshot
                  </button>
                </div>
              ) : (
                <SmoothAreaChart data={nwSeries} currency={primaryCurrency} />
              ))}

            {activeChartTab === "business" &&
              (bizSeries.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <p className="text-sm text-ink-secondary">
                    No monthly business snapshots yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate("businessos")}
                    className="os-btn-primary px-5 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    Log Business Month
                  </button>
                </div>
              ) : (
                <RevenueProfitComboChart data={bizSeries} currency={primaryCurrency} />
              ))}
          </div>
        </section>

        {/* Asset Allocation Donut Card (4 cols) */}
        <section className="xl:col-span-4 os-card-white p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <PieChart size={17} strokeWidth={2.2} className="text-ink shrink-0" />
              <h2 className="text-[17px] font-semibold text-ink truncate">Asset Allocation</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("networth")}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
            >
              Details
            </button>
          </div>

          <AllocationDonutChart
            slices={allocationSlices}
            totalLabel="Gross Assets"
            currency={primaryCurrency}
            emptyLabel="No assets"
          />
        </section>
      </div>



      {/* 5. ROW 4: Monthly Financial Pulse & Health Ratios (4 Executive Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <button
          type="button"
          onClick={() => onNavigate("ledger")}
          className="os-card-white p-5 text-left flex flex-col justify-between gap-2.5 hover:shadow-md transition-shadow cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-secondary">
              <ArrowDownLeft size={15} className="text-positive shrink-0" />
              Monthly Income
            </span>
            <span className="text-[11px] text-ink-muted tabular-nums">
              {monthlyStats.incomeCount} tx
            </span>
          </div>
          <div className="os-kpi text-[clamp(1.3rem,2.4vw,1.65rem)] text-positive break-words">
            {formatMoney(monthlyStats.income, primaryCurrency)}
          </div>
          <p className="text-[11.5px] text-ink-muted truncate">{currentMonthLabel}</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("ledger")}
          className="os-card-white p-5 text-left flex flex-col justify-between gap-2.5 hover:shadow-md transition-shadow cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-secondary">
              <ArrowUpRight size={15} className="text-negative shrink-0" />
              Monthly Expenses
            </span>
            <span className="text-[11px] text-ink-muted tabular-nums">
              {monthlyStats.expenseCount} tx
            </span>
          </div>
          <div className="os-kpi text-[clamp(1.3rem,2.4vw,1.65rem)] text-ink break-words">
            {formatMoney(monthlyStats.expense, primaryCurrency)}
          </div>
          <p className="text-[11.5px] text-ink-muted truncate tabular-nums">
            7-day avg {formatMoney(avgDailySpend, primaryCurrency)}/day
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("ledger")}
          className="os-card-sage p-5 text-left flex flex-col justify-between gap-2.5 hover:bg-sage-hover transition-colors cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-secondary">
              <Scale size={15} className="text-ink shrink-0" />
              Net Cashflow
            </span>
            <span
              className={`text-[11px] font-semibold ${
                monthlyStats.net >= 0 ? "text-positive" : "text-negative"
              }`}
            >
              {monthlyStats.net >= 0 ? "Surplus" : "Deficit"}
            </span>
          </div>
          <div
            className={`os-kpi text-[clamp(1.3rem,2.4vw,1.65rem)] break-words ${
              monthlyStats.net >= 0 ? "text-positive" : "text-negative"
            }`}
          >
            {monthlyStats.net >= 0 ? "+" : ""}
            {formatMoney(monthlyStats.net, primaryCurrency)}
          </div>
          <p className="text-[11.5px] text-ink-muted truncate tabular-nums">
            {monthlyStats.margin}% margin this month
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("networth")}
          className="os-card-sage p-5 text-left flex flex-col justify-between gap-2.5 hover:bg-sage-hover transition-colors cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-ink-secondary">
              <Clock size={15} className="text-ink shrink-0" />
              Liquid Runway
            </span>
            <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
              Debt {debtToAssetPct}%
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="os-kpi text-[clamp(1.35rem,2.6vw,1.75rem)] text-ink">
              {personalRunwayMonths}
            </span>
            <span className="text-xs font-medium text-ink-secondary">months</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-track/45 overflow-hidden">
            <div
              style={{ width: `${Math.max(4, 100 - debtToAssetPct)}%` }}
              className="h-full bg-positive rounded-full transition-all duration-300"
            />
          </div>
        </button>
      </div>

      {/* 6. ROW 5: Expense Breakdown + Business Portfolio + Custom Reserves */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Top Expense Categories Bar Chart (4 cols) */}
        <section className="lg:col-span-6 xl:col-span-4 os-card-white p-5 sm:p-6 flex flex-col gap-5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 size={17} strokeWidth={2.2} className="text-ink shrink-0" />
              <h2 className="text-[17px] font-semibold text-ink truncate">Expense Breakdown</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("ledger")}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
            >
              Ledger
            </button>
          </div>

          {topExpenseCategories.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 space-y-3">
              <p className="text-sm text-ink-secondary">No expense records yet.</p>
              <button
                type="button"
                onClick={() => openQuickAdd("expense")}
                className="px-4 py-2 rounded-xl bg-sage hover:bg-sage-hover text-ink text-xs font-semibold cursor-pointer transition-colors"
              >
                Add First Expense
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center">
              <HorizontalBarBreakdown items={topExpenseCategories} currency={primaryCurrency} />
            </div>
          )}
        </section>

        {/* Business Portfolio Performance with Fitted Logos (5 cols on xl) */}
        <section className="lg:col-span-6 xl:col-span-5 os-card-white p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 size={17} strokeWidth={2.2} className="text-ink shrink-0" />
              <h2 className="text-[17px] font-semibold text-ink truncate">Business Portfolio</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("businessos")}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
            >
              Business OS
            </button>
          </div>

          <div className="space-y-3 flex-1">
            {businessCards.map(({ biz, latest, rev, profit, clients, runway, sharePct }) => (
              <button
                key={biz.id}
                type="button"
                onClick={() => onNavigate("businessos")}
                className="w-full os-row-sage p-3.5 text-left space-y-2.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <BusinessLogoBadge business={biz} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-ink truncate">{biz.name}</div>
                      <div className="text-[11.5px] text-ink-secondary tabular-nums truncate">
                        {latest
                          ? `${clients} clients · ${runway} mo runway`
                          : "No monthly log yet"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-ink">
                      {formatMoney(rev, primaryCurrency)}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        profit >= 0 ? "text-positive" : "text-negative"
                      }`}
                    >
                      Profit {formatMoney(profit, primaryCurrency)}
                    </div>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-track/40 overflow-hidden">
                  <div
                    style={{ width: `${Math.max(rev > 0 ? 4 : 0, sharePct)}%` }}
                    className="h-full bg-ink rounded-full transition-all duration-500"
                  />
                </div>
              </button>
            ))}
          </div>

          {businessStats.kpis && (
            <div className="pt-3 border-t border-divider flex items-start gap-2 text-[12px] text-ink-secondary">
              <Target size={14} className="text-ink shrink-0 mt-0.5" />
              <p className="line-clamp-2 leading-relaxed">{businessStats.kpis}</p>
            </div>
          )}
        </section>

        {/* Custom Reserves Summary Card (3 cols on xl) */}
        <section className="lg:col-span-12 xl:col-span-3 os-card-sage-soft p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PiggyBank size={17} strokeWidth={2.2} className="text-ink shrink-0" />
                <h2 className="text-[16px] font-semibold text-ink truncate">Reserves</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("reserves")}
                className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
              >
                Open
              </button>
            </div>
            <div className="os-kpi text-[clamp(1.35rem,2.6vw,1.7rem)] text-ink break-words">
              {formatMoney(customReserveSummary.total, primaryCurrency)}
            </div>
            <p className="text-[11.5px] text-ink-secondary">
              {customReserveSummary.count === 0
                ? "No custom reserves yet"
                : `${customReserveSummary.count} custom reserve${customReserveSummary.count === 1 ? "" : "s"}`}
            </p>
          </div>

          {customReserveSummary.items.length > 0 ? (
            <div className="space-y-2.5 flex-1">
              {customReserveSummary.items.slice(0, 3).map(({ res, balance, goal, pct }) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => onNavigate("reserves")}
                  className="w-full text-left space-y-1.5 cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] tabular-nums">
                    <span className="font-medium text-ink truncate group-hover:underline">
                      {res.name}
                    </span>
                    <span className="font-semibold text-ink shrink-0">
                      {formatMoney(balance, primaryCurrency)}
                    </span>
                  </div>
                  {goal > 0 && (
                    <div className="w-full h-1.5 rounded-full bg-track/40 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(4, pct)}%` }}
                        className="h-full bg-positive rounded-full transition-all duration-300"
                      />
                    </div>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-ink-secondary leading-relaxed flex-1">
              Create named savings buckets with optional targets alongside Ahana's separate reserve.
            </p>
          )}

          <button
            type="button"
            onClick={() => onNavigate("reserves")}
            className="w-full py-2 px-3 rounded-[13px] bg-card hover:bg-nav hover:text-white text-ink text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Plus size={14} strokeWidth={2.4} />
            <span>{customReserveSummary.count === 0 ? "Create Reserve" : "Manage Reserves"}</span>
          </button>
        </section>
      </div>

      {/* 7. ROW 6: Balance Sheet Snapshot + Quick Command & Budget Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Balance Sheet Snapshot (7 cols) */}
        <section className="lg:col-span-7 os-card-white p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Scale size={17} strokeWidth={2.2} className="text-ink shrink-0" />
              <h2 className="text-[17px] font-semibold text-ink truncate">Balance Sheet Snapshot</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("networth")}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
            >
              Edit Snapshot
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-[13px]">
            {[
              { label: "Hand Cash", value: financialStats.handCash ?? 0 },
              { label: "Bank Accounts", value: financialStats.bankAccounts ?? 0 },
              { label: "Mobile Banking", value: financialStats.mobileBanking ?? 0 },
              { label: "Investments & Equity", value: financialStats.investments },
              { label: "Receivables", value: financialStats.receivables },
              {
                label: "Liabilities & Debt",
                value: -Math.max(0, financialStats.liabilities),
                isNegative: true,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-3 py-2 border-b border-divider/75 tabular-nums"
              >
                <span className="text-ink-secondary truncate">{row.label}</span>
                <span
                  className={`font-semibold shrink-0 ${
                    row.isNegative && financialStats.liabilities > 0
                      ? "text-negative"
                      : "text-ink"
                  }`}
                >
                  {formatMoney(row.value, primaryCurrency)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-[12px] text-ink-secondary tabular-nums">
              Gross Assets{" "}
              <strong className="text-ink font-semibold">
                {formatMoney(grossAssets, primaryCurrency)}
              </strong>
            </div>
            <div className="text-[14px] font-bold text-ink tabular-nums">
              Net Worth {formatMoney(financialStats.netWorth, primaryCurrency)}
            </div>
          </div>
        </section>

        {/* Quick Command Center (5 cols) */}
        <section className="lg:col-span-5 os-card-sage p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Compass size={17} strokeWidth={2.2} className="text-ink shrink-0" />
              <h2 className="text-[17px] font-semibold text-ink truncate">Quick Workspace</h2>
            </div>
            <span className="text-[11.5px] font-semibold text-ink-muted tabular-nums">
              {primaryCurrency}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 flex-1">
            {[
              { id: "ledger", label: "Ledger", sub: `${transactions.length} records`, icon: ArrowLeftRight },
              { id: "finance-manager", label: "Accounts", sub: "Multi-currency", icon: Coins },
              { id: "networth", label: "Net Worth", sub: `${netWorthEntries.length} snapshots`, icon: Wallet },
              { id: "business-lab", label: "Ventures", sub: "Idea workspace", icon: Briefcase },
            ].map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => onNavigate(tile.id)}
                  className="rounded-[18px] bg-card hover:bg-nav hover:text-white p-3.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 group min-w-0"
                >
                  <Icon size={16} className="text-ink group-hover:text-white transition-colors" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold truncate">{tile.label}</div>
                    <div className="text-[11px] text-ink-muted group-hover:text-white/70 truncate tabular-nums">
                      {tile.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 7. ROW 5: Recent Activity Timeline + AI CFO Advisor Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Recent Activity Feed (7 cols) */}
        <section className="lg:col-span-7 os-card-white p-5 sm:p-6 flex flex-col gap-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Receipt size={17} strokeWidth={2.2} className="text-ink shrink-0" />
              <h2 className="text-[17px] font-semibold text-ink truncate">Recent Activity</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("ledger")}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
            >
              View all
            </button>
          </div>

          {combinedActivities.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-ink">No activity yet</p>
              <p className="text-xs text-ink-secondary">
                Add a transaction or business snapshot to build your timeline.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-divider">
              {combinedActivities.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() =>
                    onNavigate(act.type === "transaction" ? "ledger" : "businessos")
                  }
                  className="w-full py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sage-soft flex items-center justify-center text-ink shrink-0">
                      {act.type === "transaction" ? (
                        <DollarSign size={15} />
                      ) : (
                        <Building2 size={15} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-ink truncate">
                        {act.title}
                      </div>
                      <div className="text-[11.5px] text-ink-muted truncate">
                        {act.subtitle} · {act.date || "Today"}
                      </div>
                    </div>
                  </div>
                  {act.valText && (
                    <div
                      className={`text-[13px] font-semibold tabular-nums shrink-0 ${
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
                </button>
              ))}
            </div>
          )}
        </section>

        {/* AI CFO Advisor Spotlight (5 cols) */}
        <section className="lg:col-span-5 os-card-sage p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-card flex items-center justify-center text-ink shrink-0">
                  <Bot size={20} strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink truncate">
                    AI CFO Advisor
                  </h2>
                  <p className="text-[11.5px] text-ink-secondary truncate">
                    বাংলায় যে কোনো প্রশ্ন ও অডিট
                  </p>
                </div>
              </div>
              {briefingScore !== null && (
                <RadialProgressRing
                  percent={briefingScore}
                  size={48}
                  strokeWidth={5}
                  color="var(--accent-positive)"
                  label={`${briefingScore}`}
                />
              )}
            </div>

            <p className="text-[13.5px] leading-relaxed text-ink-secondary line-clamp-4">
              {latestBriefing
                ? latestBriefing.answer.replace(/[#*]/g, "").slice(0, 190) + "…"
                : "আপনার আয়-ব্যয়, বাজেট, রিজার্ভ, ইনভেস্টমেন্ট বা বিজনেস গ্রোথ নিয়ে যে কোনো প্রশ্ন সরাসরি বাংলায় জিজ্ঞেস করুন অথবা ফুল ফিন্যান্সিয়াল অডিট চালান।"}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-divider/70">
            <div className="text-[11.5px] text-ink-secondary tabular-nums">
              Buffer {formatMoney(financialStats.remainingBudget, primaryCurrency)}
            </div>
            <button
              type="button"
              onClick={() => onNavigate("ai")}
              className="os-btn-primary px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Open AI Assistant</span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </section>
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
