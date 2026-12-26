/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { auth, ALLOWED_OWNER_EMAIL, isAuthorizedUser } from "./firebase";
import {
  FinancialTransaction,
  AssetLiabilityEntry,
  BusinessLog,
  AIDecisionLog,
  ReserveEntry,
  CustomReserve,
  CustomReserveEntry,
  UserProfile,
} from "./types";
import {
  enableCloudSync,
  disableCloudSync,
  subscribeCollection,
  subscribeLocalProfile,
} from "./services/localStore";
import Login from "./components/Login";
import ErrorBoundary from "./components/ErrorBoundary";

// Focused Financial, Portfolio & Business Modules
import Dashboard from "./components/Dashboard";
import Transactions from "./components/Transactions";
import NetWorth from "./components/NetWorth";
import BusinessOS from "./components/BusinessOS";
import CFOAdvisor from "./components/CFOAdvisor";
import Settings from "./components/Settings";
import FinanceManager from "./components/FinanceManager";
import BusinessIdeasLab from "./components/BusinessIdeasLab";
import AhanaReserve from "./components/AhanaReserve";
import Reserves from "./components/Reserves";
import LiveLocalClock from "./components/LiveLocalClock";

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
  Briefcase,
  Bot,
  Settings as SettingsIcon,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  Loader2,
  Heart,
  PiggyBank,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  group: "portfolio" | "business" | "system";
}

const NAV_GROUPS: { id: NavItem["group"]; label: string }[] = [
  { id: "portfolio", label: "Finance & Portfolio" },
  { id: "business", label: "Business" },
  { id: "system", label: "System" },
];

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Overview", icon: Home, group: "portfolio" },
  { id: "ledger", label: "Ledger", icon: ArrowLeftRight, group: "portfolio" },
  { id: "finance-manager", label: "Accounts", icon: Coins, group: "portfolio" },
  { id: "networth", label: "Net Worth", icon: Wallet, group: "portfolio" },
  { id: "ahana-reserve", label: "Ahana Reserve", icon: Heart, group: "portfolio" },
  { id: "reserves", label: "Reserves", icon: PiggyBank, group: "portfolio" },
  { id: "businessos", label: "Business OS", icon: Building2, group: "business" },
  { id: "business-lab", label: "Ventures", icon: Briefcase, group: "business" },
  { id: "ai", label: "AI CFO", icon: Bot, group: "business" },
  { id: "settings", label: "Settings", icon: SettingsIcon, group: "system" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [theme, setTheme] = useState<"light" | "midnight">(
    () => (localStorage.getItem("suite_theme") as "light" | "midnight") || "light"
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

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

  // Strict single-owner auth gate: ONLY verified nihabalmahjabin@gmail.com allowed
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        if (isAuthorizedUser(nextUser)) {
          setAuthError(null);
          setUser(nextUser);
          enableCloudSync(nextUser.uid, nextUser.email || ALLOWED_OWNER_EMAIL);
        } else {
          const rejectedEmail = nextUser.email || "this account";
          disableCloudSync();
          setUser(null);
          setAuthError(
            `Access denied for ${rejectedEmail}. Only ${ALLOWED_OWNER_EMAIL} is authorized to access this portal.`
          );
          try {
            await signOut(auth);
          } catch {
            // ignore signout errors
          }
        }
      } else {
        disableCloudSync();
        setUser(null);
      }
      setAuthReady(true);
    });

    return () => {
      unsubAuth();
      disableCloudSync();
    };
  }, []);

  // Real-time local-cached + Firestore-synced reactive streams
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [netWorthEntries, setNetWorthEntries] = useState<AssetLiabilityEntry[]>([]);
  const [businessLogs, setBusinessLogs] = useState<BusinessLog[]>([]);
  const [aiDecisions, setAiDecisions] = useState<AIDecisionLog[]>([]);
  const [reserveEntries, setReserveEntries] = useState<ReserveEntry[]>([]);
  const [customReserves, setCustomReserves] = useState<CustomReserve[]>([]);
  const [customReserveEntries, setCustomReserveEntries] = useState<CustomReserveEntry[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubTx = subscribeCollection("transactions", setTransactions);
    const unsubNw = subscribeCollection("networth", setNetWorthEntries);
    const unsubBiz = subscribeCollection("businesslogs", setBusinessLogs);
    const unsubAi = subscribeCollection("aidecisions", setAiDecisions);
    const unsubReserve = subscribeCollection("ahanaReserve", setReserveEntries);
    const unsubCustomReserves = subscribeCollection("reserves", setCustomReserves);
    const unsubCustomReserveEntries = subscribeCollection(
      "reserveEntries",
      setCustomReserveEntries
    );
    const unsubProfile = subscribeLocalProfile(setProfile);

    return () => {
      unsubTx();
      unsubNw();
      unsubBiz();
      unsubAi();
      unsubReserve();
      unsubCustomReserves();
      unsubCustomReserveEntries();
      unsubProfile();
    };
  }, [authReady, user?.uid]);

  const handleSignOut = async () => {
    disableCloudSync();
    await signOut(auth);
    setActiveTab("dashboard");
  };

  if (!authReady) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 text-ink p-6">
        <img
          src={theme === "midnight" ? "/logo-light.png" : "/logo-dark.png"}
          alt="Nihab's Portal"
          className="w-12 h-12 object-contain bg-transparent"
        />
        <div className="flex items-center gap-2 text-sm font-medium text-ink-secondary">
          <Loader2 size={16} className="animate-spin" />
          <span>Unlocking private vault...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Login
        theme={theme}
        onToggleTheme={() => setTheme(theme === "light" ? "midnight" : "light")}
        externalError={authError}
        onClearError={() => setAuthError(null)}
      />
    );
  }

  return (
    <ErrorBoundary>
      <CurrencyProvider>
        <AppShell
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          transactions={transactions}
          netWorthEntries={netWorthEntries}
          businessLogs={businessLogs}
          aiDecisions={aiDecisions}
          reserveEntries={reserveEntries}
          customReserves={customReserves}
          customReserveEntries={customReserveEntries}
          profile={profile}
          theme={theme}
          setTheme={setTheme}
          userEmail={user.email || ALLOWED_OWNER_EMAIL}
          onSignOut={handleSignOut}
        />
      </CurrencyProvider>
    </ErrorBoundary>
  );
}

interface AppShellProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  transactions: FinancialTransaction[];
  netWorthEntries: AssetLiabilityEntry[];
  businessLogs: BusinessLog[];
  aiDecisions: AIDecisionLog[];
  reserveEntries: ReserveEntry[];
  customReserves: CustomReserve[];
  customReserveEntries: CustomReserveEntry[];
  profile: UserProfile | null;
  theme: "light" | "midnight";
  setTheme: (t: "light" | "midnight") => void;
  userEmail: string;
  onSignOut: () => void;
}

function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <img
      src="/logo-light.png"
      alt="Nihab's Portal logo"
      width={size}
      height={size}
      className="object-contain bg-transparent shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

function AppShell({
  activeTab,
  setActiveTab,
  transactions,
  netWorthEntries,
  businessLogs,
  aiDecisions,
  reserveEntries,
  customReserves,
  customReserveEntries,
  profile,
  theme,
  setTheme,
  userEmail,
  onSignOut,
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
    const origAmt =
      entry.originalAmounts?.[field as keyof NonNullable<AssetLiabilityEntry["originalAmounts"]>];
    const origCur =
      entry.originalCurrencies?.[
        field as keyof NonNullable<AssetLiabilityEntry["originalCurrencies"]>
      ];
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

    const handCash = getNwField(activeNw, "cash");
    const bankAccountsVal = getNwField(activeNw, "bankAccounts");
    const mobileBankingApps = activeNw?.mobileBankingApps?.length
      ? activeNw.mobileBankingApps.map((a) => ({
          id: a.id,
          name: a.name,
          amount: convertAmount(
            a.balance || 0,
            a.currency || primaryCurrency,
            primaryCurrency,
            rates
          ),
          originalBalance: a.balance || 0,
          currency: a.currency || primaryCurrency,
        }))
      : [];
    const mobileBankingVal =
      mobileBankingApps.length > 0
        ? mobileBankingApps.reduce((sum, a) => sum + a.amount, 0)
        : getNwField(activeNw, "mobileBanking");
    const baseLiquid = handCash + bankAccountsVal + mobileBankingVal;
    const cashVal = baseLiquid + txRunningAdjustment;
    const investVal = activeNw
      ? getNwField(activeNw, "investments") +
        getNwField(activeNw, "crypto") +
        getNwField(activeNw, "realEstate") +
        getNwField(activeNw, "businessEquity")
      : 0;
    const receiveVal = getNwField(activeNw, "receivables");
    const liabVal = getNwField(activeNw, "liabilities");
    const baseNetWorth = activeNw
      ? baseLiquid + investVal + receiveVal - liabVal
      : 0;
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

    // Group by businessId (or legacy key) and pick the latest month for each business
    const latestByBiz = new Map<string, BusinessLog>();
    businessLogs.forEach((log) => {
      const key = log.businessId || "__default__";
      const existing = latestByBiz.get(key);
      if (!existing || log.date > existing.date || (log.date === existing.date && (log.updatedAt || "") > (existing.updatedAt || ""))) {
        latestByBiz.set(key, log);
      }
    });
    const latestBizLogs = Array.from(latestByBiz.values());

    const bizRevenue = latestBizLogs.reduce((sum, log) => sum + getBizField(log, "revenue"), 0);
    const bizProfit = latestBizLogs.reduce((sum, log) => sum + getBizField(log, "profit"), 0);
    const bizBurn = latestBizLogs.reduce((sum, log) => sum + getBizField(log, "burnRate"), 0);
    const bizCustomers = latestBizLogs.reduce((sum, log) => sum + (log.customers || 0), 0);
    const bizRunway = latestBizLogs.length > 0
      ? Math.max(...latestBizLogs.map((log) => log.runway || 0))
      : 0;
    const bizKpis = latestBizLogs
      .map((log) => (log.kpis ? (log.businessName ? `${log.businessName}: ${log.kpis}` : log.kpis) : ""))
      .filter(Boolean)
      .join(" · ");

    return {
      financial: {
        cashAndBanks: cashVal,
        handCash,
        bankAccounts: bankAccountsVal,
        mobileBanking: mobileBankingVal,
        mobileBankingApps,
        txAdjustment: txRunningAdjustment,
        investments: investVal,
        receivables: receiveVal,
        liabilities: liabVal,
        netWorth: nwVal,
        savingsRate: Math.max(0, savingsRate),
        remainingBudget,
      },
      business: {
        revenue: bizRevenue,
        profit: bizProfit,
        burnRate: bizBurn,
        runway: bizRunway,
        customers: bizCustomers,
        kpis: bizKpis,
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

  const renderGroupedNav = () => (
    <div className="flex-1 space-y-5 py-2">
      {NAV_GROUPS.map((group) => {
        const items = NAV_ITEMS.filter((i) => i.group === group.id);
        return (
          <div key={group.id} className="space-y-1">
            <div className="px-3.5 pb-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/45">
              {group.label}
            </div>
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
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
          </div>
        );
      })}
    </div>
  );

  const renderDockFooter = () => (
    <div className="pt-4 mt-2 border-t border-white/10 space-y-2">
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-[14px] bg-white/8"
        role="group"
        aria-label="Currency switcher"
      >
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
          type="button"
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
          type="button"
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
      <button
        type="button"
        onClick={onSignOut}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[14px] bg-white/[0.06] hover:bg-white/[0.12] text-white/75 hover:text-white transition-colors cursor-pointer"
        title={`Signed in as ${userEmail}`}
      >
        <span className="text-[11px] font-medium truncate">{userEmail}</span>
        <LogOut size={14} className="shrink-0" />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen w-full text-ink flex flex-col lg:flex-row relative">
      {/* Desktop Floating Black Navigation Dock Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[236px] xl:w-[260px] shrink-0 p-3.5 xl:p-5 pr-0 sticky top-0 h-screen">
        <div
          className="flex flex-col h-full bg-nav rounded-[28px] xl:rounded-[30px] p-3.5 xl:p-4 text-white overflow-y-auto no-scrollbar"
          style={{ boxShadow: "var(--shadow-dock)" }}
        >
          {/* Brand header inside dock */}
          <button
            type="button"
            onClick={() => navigate("dashboard")}
            className="flex items-center gap-3 px-2 pt-2 pb-5 mb-2 border-b border-white/10 text-left cursor-pointer"
          >
            <BrandMark size={38} />
            <div className="min-w-0">
              <div className="font-display text-[15px] font-bold tracking-[-0.02em] text-white truncate">
                Nihab's Portal
              </div>
              <div className="text-[11.5px] font-medium text-white/60 truncate">
                Wealth & Business
              </div>
            </div>
          </button>

          <nav aria-label="Primary navigation" className="flex-1 flex flex-col">
            {renderGroupedNav()}
          </nav>

          {renderDockFooter()}
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main
        className={`flex-1 min-w-0 ${
          activeTab === "ai"
            ? "px-3 pt-3 pb-3 sm:px-5 sm:pt-4 sm:pb-4 lg:px-6 lg:py-4 flex flex-col min-h-[100dvh]"
            : "px-3.5 pt-3.5 pb-8 sm:px-6 sm:pt-5 md:px-8 lg:px-8 xl:px-12 lg:py-7 xl:py-8"
        }`}
      >
        <div
          className={`w-full mx-auto ${
            activeTab === "ai" ? "max-w-none flex-1 flex flex-col min-h-0" : "max-w-[1380px]"
          }`}
        >
          {/* Shared Brand & Live Local Clock Header (on all pages outside Overview, which renders its hero header) */}
          {activeTab !== "dashboard" && (
            <header
              className={`flex items-center justify-between pt-1 gap-3 ${
                activeTab === "ai" ? "mb-3 lg:mb-4 shrink-0" : "mb-5 lg:mb-6"
              }`}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden w-10 h-10 rounded-full bg-nav text-white flex items-center justify-center shrink-0 cursor-pointer shadow-[var(--shadow-soft)]"
                >
                  <Menu size={18} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => navigate("dashboard")}
                  aria-label="Go to Overview"
                  title="Go to Overview"
                  className="flex items-center gap-2.5 sm:gap-3 min-w-0 text-left cursor-pointer rounded-2xl pr-2 py-0.5 transition-opacity hover:opacity-80 active:opacity-70"
                >
                  <img
                    src={theme === "midnight" ? "/logo-light.png" : "/logo-dark.png"}
                    alt="Nihab's Portal"
                    className="w-9 h-9 sm:w-10 sm:h-10 object-contain bg-transparent shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-display text-[16px] font-bold tracking-[-0.02em] text-ink truncate leading-tight">
                      Nihab Al Mahjabin
                    </div>
                    <LiveLocalClock prefix={currentNavItem.label} />
                  </div>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setTheme(theme === "light" ? "midnight" : "light")}
                aria-label="Toggle color theme"
                className="lg:hidden w-10 h-10 rounded-full bg-sage flex items-center justify-center text-ink cursor-pointer transition-colors hover:bg-sage-hover shrink-0"
              >
                {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
              </button>
            </header>
          )}

          {/* Active Page View */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={activeTab === "ai" ? "flex-1 flex flex-col min-h-0" : undefined}
            >
              {activeTab === "dashboard" && (
                <Dashboard
                  financialStats={aggregated.financial}
                  businessStats={aggregated.business}
                  transactions={transactions}
                  netWorthEntries={netWorthEntries}
                  businessLogs={businessLogs}
                  aiDecisions={aiDecisions}
                  reserveEntries={reserveEntries}
                  customReserves={customReserves}
                  customReserveEntries={customReserveEntries}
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

              {activeTab === "ahana-reserve" && (
                <AhanaReserve entries={reserveEntries} profile={profile} />
              )}

              {activeTab === "reserves" && (
                <Reserves reserves={customReserves} entries={customReserveEntries} />
              )}

              {activeTab === "businessos" && <BusinessOS />}

              {activeTab === "business-lab" && <BusinessIdeasLab />}

              {activeTab === "ai" && (
                <CFOAdvisor
                  financialContext={aggregated.financial}
                  businessContext={aggregated.business}
                  transactions={transactions}
                  businessLogs={businessLogs}
                />
              )}

              {activeTab === "settings" && (
                <Settings theme={theme} setTheme={setTheme} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Slide-Out Navigation Drawer */}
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
                <button
                  type="button"
                  onClick={() => navigate("dashboard")}
                  aria-label="Go to Overview"
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer transition-opacity hover:opacity-85"
                >
                  <BrandMark size={38} />
                  <div className="min-w-0">
                    <div className="font-display text-[15px] font-bold tracking-[-0.02em] text-white truncate">
                      Nihab's Portal
                    </div>
                    <div className="text-[11.5px] font-medium text-white/60 truncate">
                      Wealth & Business
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>

              {renderGroupedNav()}
              {renderDockFooter()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
