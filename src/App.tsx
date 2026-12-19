/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  FinancialTransaction,
  AssetLiabilityEntry,
  LifeLog,
  BusinessLog,
  AIDecisionLog,
  UserProfile,
} from "./types";
import {
  subscribeCollection,
  subscribeLocalProfile,
} from "./services/localStore";

// Component Panel Imports (all existing modules preserved)
import Dashboard from "./components/Dashboard";
import Transactions from "./components/Transactions";
import NetWorth from "./components/NetWorth";
import LifeOS from "./components/LifeOS";
import BusinessOS from "./components/BusinessOS";
import CFOAdvisor from "./components/CFOAdvisor";
import Settings from "./components/Settings";
import FinanceManager from "./components/FinanceManager";
import BusinessIdeasLab from "./components/BusinessIdeasLab";
import StudyCommandCenter from "./components/StudyCommandCenter";

// Currency context
import { CurrencyProvider, useCurrency } from "./context/CurrencyContext";
import { SUPPORTED_CURRENCIES, convertAmount } from "./utils/currency";

// Icons
import {
  Home,
  ArrowLeftRight,
  Coins,
  Wallet,
  Building2,
  Lightbulb,
  Heart,
  GraduationCap,
  Sparkles,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Menu,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  group: "core" | "finance" | "work" | "system";
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Home", shortLabel: "Home", icon: Home, group: "core" },
  { id: "ledger", label: "Finance Ledger", shortLabel: "Ledger", icon: ArrowLeftRight, group: "finance" },
  { id: "finance-manager", label: "Finance Manager", shortLabel: "Manager", icon: Coins, group: "finance" },
  { id: "networth", label: "Net Worth", shortLabel: "Wealth", icon: Wallet, group: "finance" },
  { id: "lifeos", label: "Life OS", shortLabel: "Life", icon: Heart, group: "core" },
  { id: "study", label: "Study Center", shortLabel: "Study", icon: GraduationCap, group: "core" },
  { id: "businessos", label: "Business OS", shortLabel: "Business", icon: Building2, group: "work" },
  { id: "business-lab", label: "Ideas Lab", shortLabel: "Ideas", icon: Lightbulb, group: "work" },
  { id: "ai", label: "AI CFO Advisor", shortLabel: "Advisor", icon: Sparkles, group: "work" },
  { id: "settings", label: "Settings", shortLabel: "Settings", icon: SettingsIcon, group: "system" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [theme, setTheme] = useState<"light" | "midnight">(
    () => (localStorage.getItem("suite_theme") as "light" | "midnight") || "light"
  );

  useEffect(() => {
    localStorage.setItem("suite_theme", theme);
    const root = window.document.documentElement;
    const body = window.document.body;
    if (theme === "midnight") {
      root.classList.add("theme-midnight", "dark");
      root.classList.remove("theme-light");
      body.classList.add("theme-midnight", "dark");
      body.classList.remove("theme-light");
    } else {
      root.classList.add("theme-light");
      root.classList.remove("theme-midnight", "dark");
      body.classList.add("theme-light");
      body.classList.remove("theme-midnight", "dark");
    }
  }, [theme]);

  // Real-time local reactive streams
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [netWorthEntries, setNetWorthEntries] = useState<AssetLiabilityEntry[]>([]);
  const [lifeLogs, setLifeLogs] = useState<LifeLog[]>([]);
  const [businessLogs, setBusinessLogs] = useState<BusinessLog[]>([]);
  const [aiDecisions, setAiDecisions] = useState<AIDecisionLog[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const unsubTx = subscribeCollection("transactions", setTransactions);
    const unsubNw = subscribeCollection("networth", setNetWorthEntries);
    const unsubLife = subscribeCollection("lifelogs", setLifeLogs);
    const unsubBiz = subscribeCollection("businesslogs", setBusinessLogs);
    const unsubAi = subscribeCollection("aidecisions", setAiDecisions);
    const unsubProfile = subscribeLocalProfile(setProfile);

    return () => {
      unsubTx();
      unsubNw();
      unsubLife();
      unsubBiz();
      unsubAi();
      unsubProfile();
    };
  }, []);

  return (
    <CurrencyProvider>
      <AppShell
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        transactions={transactions}
        netWorthEntries={netWorthEntries}
        lifeLogs={lifeLogs}
        businessLogs={businessLogs}
        aiDecisions={aiDecisions}
        profile={profile}
        theme={theme}
        setTheme={setTheme}
      />
    </CurrencyProvider>
  );
}

interface AppShellProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  transactions: FinancialTransaction[];
  netWorthEntries: AssetLiabilityEntry[];
  lifeLogs: LifeLog[];
  businessLogs: BusinessLog[];
  aiDecisions: AIDecisionLog[];
  profile: UserProfile | null;
  theme: "light" | "midnight";
  setTheme: (t: "light" | "midnight") => void;
}

function AppShell({
  activeTab,
  setActiveTab,
  transactions,
  netWorthEntries,
  lifeLogs,
  businessLogs,
  aiDecisions,
  profile,
  theme,
  setTheme,
}: AppShellProps) {
  const { primaryCurrency, rates, setSystemCurrencies } = useCurrency();

  const getTxAmount = (t: FinancialTransaction) => {
    if (t.originalAmount !== undefined && t.originalCurrency) {
      return convertAmount(t.originalAmount, t.originalCurrency, primaryCurrency, rates);
    }
    return t.amount;
  };

  const getNwField = (entry: AssetLiabilityEntry | null, field: keyof AssetLiabilityEntry) => {
    if (!entry) return 0;
    const origAmt = entry.originalAmounts?.[field as keyof NonNullable<AssetLiabilityEntry["originalAmounts"]>];
    const origCur = entry.originalCurrencies?.[field as keyof NonNullable<AssetLiabilityEntry["originalCurrencies"]>];
    if (origAmt !== undefined && origCur) {
      return convertAmount(origAmt, origCur, primaryCurrency, rates);
    }
    const raw = entry[field];
    return typeof raw === "number" ? raw : 0;
  };

  const getBizField = (entry: BusinessLog | null, field: "revenue" | "profit" | "burnRate") => {
    if (!entry) return 0;
    const origAmt = entry.originalAmounts?.[field];
    const origCur = entry.originalCurrencies?.[field];
    if (origAmt !== undefined && origCur) {
      return convertAmount(origAmt, origCur, primaryCurrency, rates);
    }
    return entry[field] || 0;
  };

  // Real-time Stats Aggregators (converted live to selected BDT/USD/EUR display currency)
  const aggregated = (() => {
    const activeNw = netWorthEntries[0] || null;
    const lastSnapshotDate = activeNw ? activeNw.date : "0000-00-00";

    const subsequentTx = transactions.filter((t) => t.date > lastSnapshotDate);
    const txRunningAdjustment = subsequentTx.reduce((acc, t) => {
      const amt = getTxAmount(t);
      return t.type === "income" ? acc + amt : acc - amt;
    }, 0);

    const cashVal =
      (activeNw
        ? getNwField(activeNw, "cash") +
          getNwField(activeNw, "bankAccounts") +
          getNwField(activeNw, "mobileBanking")
        : 0) + txRunningAdjustment;
    const investVal = activeNw
      ? getNwField(activeNw, "investments") +
        getNwField(activeNw, "crypto") +
        getNwField(activeNw, "realEstate") +
        getNwField(activeNw, "businessEquity")
      : 0;
    const receiveVal = getNwField(activeNw, "receivables");
    const liabVal = getNwField(activeNw, "liabilities");
    const baseNetWorth = activeNw ? cashVal - txRunningAdjustment + investVal + receiveVal - liabVal : 0;
    const nwVal = baseNetWorth + txRunningAdjustment;

    const totalIncome = transactions
      .filter((t) => t.type === "income")
      .reduce((sum, t) => sum + getTxAmount(t), 0);
    const totalExpense = transactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + getTxAmount(t), 0);
    const savingsRate =
      totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const cutoff = sevenDaysAgo.toISOString().split("T")[0];
    const recentExpenses = transactions
      .filter((t) => t.type === "expense" && t.date >= cutoff)
      .reduce((sum, t) => sum + getTxAmount(t), 0);
    const weeklyBudget = profile?.weeklyBudget || 0;
    const remainingBudget = weeklyBudget > 0 ? Math.max(0, weeklyBudget - recentExpenses) : 0;

    const studyHours =
      lifeLogs.length > 0
        ? lifeLogs.reduce((sum, l) => sum + l.studyHours, 0) / lifeLogs.length
        : 0;
    const productivity =
      lifeLogs.length > 0
        ? lifeLogs.reduce((sum, l) => sum + l.productivityScore, 0) / lifeLogs.length
        : 0;
    const consistency =
      lifeLogs.length > 0
        ? (lifeLogs.filter((l) => l.lifeScore >= 70).length / lifeLogs.length) * 100
        : 0;
    const overallLifeScore =
      lifeLogs.length > 0
        ? lifeLogs.reduce((sum, l) => sum + l.lifeScore, 0) / lifeLogs.length
        : 0;

    const activeBiz = businessLogs[0] || null;

    return {
      financial: {
        cashAndBanks: cashVal,
        investments: investVal,
        receivables: receiveVal,
        liabilities: liabVal,
        netWorth: nwVal,
        savingsRate: Math.max(0, savingsRate),
        remainingBudget,
      },
      life: {
        avgStudy: parseFloat(studyHours.toFixed(1)),
        productivity: Math.round(productivity),
        disciplineSummary: lifeLogs[0]?.dailyHabits?.join(", ") || "Not logged yet",
        consistencyScore: Math.round(consistency),
        overallLifeScore: Math.round(overallLifeScore),
      },
      business: {
        revenue: getBizField(activeBiz, "revenue"),
        profit: getBizField(activeBiz, "profit"),
        burnRate: getBizField(activeBiz, "burnRate"),
        runway: activeBiz ? activeBiz.runway : 0,
        customers: activeBiz ? activeBiz.customers : 0,
        kpis: activeBiz ? activeBiz.kpis : "",
      },
    };
  })();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = (tab: string) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentNavItem = NAV_ITEMS.find((i) => i.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen w-full text-ink flex flex-col lg:flex-row relative">
      {/* Desktop Floating Black Navigation Dock Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] shrink-0 p-4 pr-0 sticky top-0 h-screen">
        <div
          className="flex flex-col h-full bg-nav rounded-[30px] p-4 text-white overflow-y-auto no-scrollbar"
          style={{ boxShadow: "var(--shadow-dock)" }}
        >
          {/* Profile / Brand header inside dock */}
          <div className="flex items-center gap-3 px-2 pt-2 pb-5 mb-2 border-b border-white/10">
            <div className="w-10 h-10 rounded-full bg-white text-[#111312] flex items-center justify-center font-semibold text-sm shrink-0">
              N
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold tracking-tight text-white truncate">
                Nihab's Portal
              </div>
              <div className="text-[11px] text-white/50 truncate">
                Personal Life OS
              </div>
            </div>
          </div>

          {/* All 10 Navigation Items */}
          <nav className="flex-1 space-y-1 py-2" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[18px] text-[13px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-nav-active-bg text-nav-active-fg font-semibold shadow-sm"
                      : "text-nav-fg hover:text-white hover:bg-white/8"
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.2 : 1.75} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Currency & Theme Switchers inside Dock Footer */}
          <div className="pt-4 mt-2 border-t border-white/10 space-y-2">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[14px] bg-white/8" role="group" aria-label="Currency switcher">
              {SUPPORTED_CURRENCIES.map((cur) => (
                <button
                  key={cur.code}
                  type="button"
                  onClick={() => setSystemCurrencies(cur.code, cur.code)}
                  className={`py-1.5 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer ${
                    primaryCurrency === cur.code
                      ? "bg-white text-[#111312]"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  {cur.code}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-white/8">
              <button
                onClick={() => setTheme("light")}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-[12px] text-[11px] font-medium transition-all cursor-pointer ${
                  theme === "light"
                    ? "bg-white text-[#111312] font-semibold"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <Sun size={13} />
                <span>Mint</span>
              </button>
              <button
                onClick={() => setTheme("midnight")}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-[12px] text-[11px] font-medium transition-all cursor-pointer ${
                  theme === "midnight"
                    ? "bg-white text-[#111312] font-semibold"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <Moon size={13} />
                <span>Night</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 min-w-0 px-4 pt-4 pb-8 sm:px-6 lg:px-10 lg:py-8 lg:pb-12">
        <div className="max-w-5xl mx-auto">
          {/* Compact Mobile Header (hidden on Home where Dashboard has the profile hero) */}
          {activeTab !== "dashboard" && (
            <div className="flex lg:hidden items-center justify-between mb-5 pt-1 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="w-10 h-10 rounded-full bg-nav text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[var(--shadow-soft)]"
                >
                  <Menu size={18} strokeWidth={2} />
                </button>
                <div className="min-w-0">
                  <div className="text-[17px] font-semibold tracking-tight text-ink truncate">
                    {currentNavItem.label}
                  </div>
                  <div className="text-[11px] text-ink-secondary truncate">
                    {new Date().toLocaleDateString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setTheme(theme === "light" ? "midnight" : "light")}
                aria-label="Toggle color theme"
                className="w-10 h-10 rounded-full bg-sage flex items-center justify-center text-ink cursor-pointer transition-colors hover:bg-sage-hover shrink-0"
              >
                {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
              </button>
            </div>
          )}

          {/* Active Page View */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === "dashboard" && (
                <Dashboard
                  financialStats={aggregated.financial}
                  lifeStats={aggregated.life}
                  businessStats={aggregated.business}
                  transactions={transactions}
                  netWorthEntries={netWorthEntries}
                  lifeLogs={lifeLogs}
                  businessLogs={businessLogs}
                  aiDecisions={aiDecisions}
                  onNavigate={navigate}
                  theme={theme}
                  onToggleTheme={() => setTheme(theme === "light" ? "midnight" : "light")}
                  onOpenMenu={() => setMobileMenuOpen(true)}
                />
              )}

              {activeTab === "ledger" && <Transactions />}

              {activeTab === "finance-manager" && (
                <FinanceManager transactions={transactions} />
              )}

              {activeTab === "networth" && (
                <NetWorth transactions={transactions} />
              )}

              {activeTab === "businessos" && <BusinessOS />}

              {activeTab === "lifeos" && <LifeOS />}

              {activeTab === "ai" && (
                <CFOAdvisor
                  financialContext={aggregated.financial}
                  lifeContext={aggregated.life}
                  businessContext={aggregated.business}
                />
              )}

              {activeTab === "business-lab" && <BusinessIdeasLab />}

              {activeTab === "study" && <StudyCommandCenter />}

              {activeTab === "settings" && (
                <Settings theme={theme} setTheme={setTheme} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Slide-Out Navigation Drawer (No Bottom Nav Bar) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 bg-black/40 backdrop-blur-[2px] z-40"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden fixed top-3 bottom-3 left-3 w-[272px] max-w-[82vw] z-50 bg-nav rounded-[30px] p-4 text-white flex flex-col overflow-y-auto no-scrollbar"
              style={{ boxShadow: "var(--shadow-dock)" }}
            >
              <div className="flex items-center justify-between gap-3 px-2 pt-2 pb-5 mb-2 border-b border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white text-[#111312] flex items-center justify-center font-semibold text-sm shrink-0">
                    N
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold tracking-tight text-white truncate">
                      Nihab's Portal
                    </div>
                    <div className="text-[11px] text-white/50 truncate">
                      Personal Life OS
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="flex-1 space-y-1 py-2">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[18px] text-[13px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-nav-active-bg text-nav-active-fg font-semibold shadow-sm"
                          : "text-nav-fg hover:text-white hover:bg-white/8"
                      }`}
                    >
                      <Icon size={18} strokeWidth={active ? 2.2 : 1.75} className="shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 mt-2 border-t border-white/10 space-y-2">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-[14px] bg-white/8" role="group" aria-label="Currency switcher">
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <button
                      key={cur.code}
                      type="button"
                      onClick={() => setSystemCurrencies(cur.code, cur.code)}
                      className={`py-1.5 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer ${
                        primaryCurrency === cur.code
                          ? "bg-white text-[#111312]"
                          : "text-white/60 hover:text-white"
                      }`}
                    >
                      {cur.code}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-white/8">
                  <button
                    onClick={() => setTheme("light")}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-[12px] text-[11px] font-medium transition-all cursor-pointer ${
                      theme === "light"
                        ? "bg-white text-[#111312] font-semibold"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    <Sun size={13} />
                    <span>Mint</span>
                  </button>
                  <button
                    onClick={() => setTheme("midnight")}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-[12px] text-[11px] font-medium transition-all cursor-pointer ${
                      theme === "midnight"
                        ? "bg-white text-[#111312] font-semibold"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    <Moon size={13} />
                    <span>Night</span>
                  </button>
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
