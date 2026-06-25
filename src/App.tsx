/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { auth, db } from "./firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { collection, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { 
  FinancialTransaction, 
  AssetLiabilityEntry, 
  LifeLog, 
  BusinessLog,
  AIDecisionLog
} from "./types";

// Component Panel Imports
import Login from "./components/Login";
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
import { formatMoney } from "./utils/currency";

// Icons
import { 
  LayoutDashboard, 
  DollarSign, 
  Wallet, 
  Heart, 
  Building, 
  Cpu, 
  Settings as SettingsIcon, 
  LogOut,
  Target,
  User as UserIcon,
  RefreshCw,
  AlertTriangle,
  Coins,
  Lightbulb,
  GraduationCap
} from "lucide-react";
import { motion } from "motion/react";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [theme, setTheme] = useState<"light" | "midnight">(
    () => (localStorage.getItem("suite_theme") as "light" | "midnight") || "light"
  );

  useEffect(() => {
    localStorage.setItem("suite_theme", theme);
    const root = window.document.documentElement;
    const body = window.document.body;
    if (theme === "midnight") {
      root.classList.add("theme-midnight");
      root.classList.remove("theme-light");
      body.classList.add("theme-midnight");
      body.classList.remove("theme-light");
    } else {
      root.classList.add("theme-light");
      root.classList.remove("theme-midnight");
      body.classList.add("theme-light");
      body.classList.remove("theme-midnight");
    }
  }, [theme]);

  // Real-time Master Streams
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [netWorthEntries, setNetWorthEntries] = useState<AssetLiabilityEntry[]>([]);
  const [lifeLogs, setLifeLogs] = useState<LifeLog[]>([]);
  const [businessLogs, setBusinessLogs] = useState<BusinessLog[]>([]);
  const [aiDecisions, setAiDecisions] = useState<AIDecisionLog[]>([]);

  // Stream loadings
  const [loadingData, setLoadingData] = useState(false);

  const NIHAB_EMAIL = "nihabalmahjabin@gmail.com";

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        if (currentUser.email === NIHAB_EMAIL) {
          setUser(currentUser);
        } else {
          // Instantly kick out unauthorized sessions
          await signOut(auth);
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setAuthChecked(true);
    });
    return () => unsubscribe();
  }, []);

  // Sync Master Data Streams when Authenticated
  useEffect(() => {
    if (!user) return;
    setLoadingData(true);

    const txQuery = query(collection(db, "users", user.uid, "transactions"), orderBy("date", "desc"), limit(100));
    const nwQuery = query(collection(db, "users", user.uid, "networth"), orderBy("date", "desc"), limit(12));
    const lifeQuery = query(collection(db, "users", user.uid, "lifelogs"), orderBy("date", "desc"), limit(30));
    const bizQuery = query(collection(db, "users", user.uid, "businesslogs"), orderBy("date", "desc"), limit(12));

    const unsubTx = onSnapshot(txQuery, (snapshot) => {
      const items: FinancialTransaction[] = [];
      snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() } as FinancialTransaction));
      setTransactions(items);
    });

    const unsubNw = onSnapshot(nwQuery, (snapshot) => {
      const items: AssetLiabilityEntry[] = [];
      snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() } as AssetLiabilityEntry));
      setNetWorthEntries(items);
    });

    const unsubLife = onSnapshot(lifeQuery, (snapshot) => {
      const items: LifeLog[] = [];
      snapshot.forEach(doc => {
        items.push({ id: doc.id, ...doc.data() } as LifeLog);
      });
      setLifeLogs(items);
    });

    const unsubBiz = onSnapshot(bizQuery, (snapshot) => {
      const items: BusinessLog[] = [];
      snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() } as BusinessLog));
      setBusinessLogs(items);
      setLoadingData(false);
    });

    const aiQuery = query(collection(db, "users", user.uid, "aidecisions"), orderBy("timestamp", "desc"), limit(10));
    const unsubAi = onSnapshot(aiQuery, (snapshot) => {
      const items: AIDecisionLog[] = [];
      snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() } as AIDecisionLog));
      setAiDecisions(items);
    });

    return () => {
      unsubTx();
      unsubNw();
      unsubLife();
      unsubBiz();
      unsubAi();
    };
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setActiveTab("dashboard");
  };

  // --- Real-time Stats Aggregators for Dashboard context ---
  const getAggregatedStats = () => {
    const activeNw = netWorthEntries[0] || null;
    const lastSnapshotDate = activeNw ? activeNw.date : "0000-00-00";

    // subsequent transaction balance adjustment
    const subsequentTx = transactions.filter(t => t.date > lastSnapshotDate);
    const txRunningAdjustment = subsequentTx.reduce((acc, t) => {
      return t.type === "income" ? acc + t.amount : acc - t.amount;
    }, 0);
    
    // Financial aggregations
    const cashVal = (activeNw ? (activeNw.cash + activeNw.bankAccounts + activeNw.mobileBanking) : 0) + txRunningAdjustment;
    const investVal = activeNw ? activeNw.investments + activeNw.crypto + activeNw.realEstate + activeNw.businessEquity : 0;
    const receiveVal = activeNw ? activeNw.receivables : 0;
    const liabVal = activeNw ? activeNw.liabilities : 0;
    const nwVal = (activeNw ? activeNw.netWorth : 0) + txRunningAdjustment;

    const totalIncome = transactions.filter(t => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const totalExpense = transactions.filter(t => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
    const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

    // Life aggregations
    const studyHours = lifeLogs.length > 0 ? lifeLogs.reduce((sum, l) => sum + l.studyHours, 0) / lifeLogs.length : 0;
    const productivity = lifeLogs.length > 0 ? lifeLogs.reduce((sum, l) => sum + l.productivityScore, 0) / lifeLogs.length : 0;
    const consistency = lifeLogs.length > 0 ? (lifeLogs.filter(l => l.lifeScore >= 70).length / lifeLogs.length) * 100 : 0;
    const overallLifeScore = lifeLogs.length > 0 ? lifeLogs.reduce((sum, l) => sum + l.lifeScore, 0) / lifeLogs.length : 0;

    // Business aggregations
    const activeBiz = businessLogs[0] || null;

    return {
      financial: {
        cashAndBanks: cashVal,
        investments: investVal,
        receivables: receiveVal,
        liabilities: liabVal,
        netWorth: nwVal,
        savingsRate: Math.max(0, savingsRate),
        remainingBudget: 0
      },
      life: {
        avgStudy: parseFloat(studyHours.toFixed(1)),
        productivity: Math.round(productivity),
        disciplineSummary: lifeLogs[0]?.dailyHabits?.join(", ") || "Average",
        consistencyScore: Math.round(consistency),
        overallLifeScore: Math.round(overallLifeScore)
      },
      business: {
        revenue: activeBiz ? activeBiz.revenue : 0,
        profit: activeBiz ? activeBiz.profit : 0,
        burnRate: activeBiz ? activeBiz.burnRate : 0,
        runway: activeBiz ? activeBiz.runway : 0,
        customers: activeBiz ? activeBiz.customers : 0,
        kpis: activeBiz ? activeBiz.kpis : ""
      }
    };
  };

  const aggregated = getAggregatedStats();

  // Authentication barrier spinner
  if (!authChecked) {
    return (
      <div className={theme === "midnight" ? "theme-midnight" : "theme-light"}>
        <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center space-y-4 text-neutral-900">
          <RefreshCw className="animate-spin text-neutral-800" size={32} />
          <span className="text-xs text-neutral-800 font-mono tracking-widest uppercase font-bold">Initializing Secure Security Gateways...</span>
        </div>
      </div>
    );
  }

  // Identity verification screen
  if (!user) {
    return (
      <div className={theme === "midnight" ? "theme-midnight" : "theme-light"}>
        <Login onAuthSuccess={() => {}} />
      </div>
    );
  }

  return (
    <div className={theme === "midnight" ? "theme-midnight font-sans" : "theme-light font-sans"}>
      <CurrencyProvider userId={user.uid}>
        <AppContent 
          user={user}
          handleLogout={handleLogout}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          loadingData={loadingData}
          transactions={transactions}
          netWorthEntries={netWorthEntries}
          lifeLogs={lifeLogs}
          businessLogs={businessLogs}
          aiDecisions={aiDecisions}
          aggregated={aggregated}
          theme={theme}
          setTheme={setTheme}
        />
      </CurrencyProvider>
    </div>
  );
}

interface AppContentProps {
  user: User;
  handleLogout: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  loadingData: boolean;
  transactions: FinancialTransaction[];
  netWorthEntries: AssetLiabilityEntry[];
  lifeLogs: LifeLog[];
  businessLogs: BusinessLog[];
  aiDecisions: AIDecisionLog[];
  aggregated: any;
  theme: "light" | "midnight";
  setTheme: (t: "light" | "midnight") => void;
}

function AppContent({
  user,
  handleLogout,
  activeTab,
  setActiveTab,
  loadingData,
  transactions,
  netWorthEntries,
  lifeLogs,
  businessLogs,
  aiDecisions,
  aggregated,
  theme,
  setTheme
}: AppContentProps) {
  const { primaryCurrency } = useCurrency();
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 flex flex-col md:flex-row relative font-sans transition-colors duration-200">
      
      {/* Dynamic Desktop Sidebar Cockpit - Styled exactly like mockup sidebar */}
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-neutral-200/85 flex flex-col shrink-0 pt-4 pb-4 pr-4 pl-[16px]">
        {/* Branding header */}
        <div className="pb-4 border-b border-neutral-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-750">
              <Target size={16} />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-neutral-900 font-sans">NIHAB'S PORTAL</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9px] text-neutral-400 font-mono block uppercase tracking-wider">PRIVATE SUITE</span>
                <span className="text-[8px] px-1.5 py-0.5 font-mono rounded bg-neutral-50 border border-neutral-150 flex items-center gap-1 shrink-0">
                  <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`}></span>
                  <span className="text-neutral-500 font-bold">{isOnline ? "ONLINE" : "OFFLINE OS"}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* User context card lock */}
        <div className="p-3 my-4 bg-neutral-50/70 border border-neutral-150 rounded-2xl flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-neutral-200 text-neutral-700 flex items-center justify-center text-xs font-bold">
            N
          </div>
          <div className="overflow-hidden">
            <span className="text-xs font-bold block text-neutral-800 font-sans">NihAb Al MAhjAbiN</span>
            <span className="text-[9.5px] font-mono text-neutral-450 truncate block">nihabalmahjabin@gmail.com</span>
          </div>
        </div>

        {/* Sidebar Nav Items (Exactly modeled after the mockup screenshot nav style) */}
        <nav className="flex-1 space-y-1">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "dashboard" 
                ? "bg-neutral-900 text-white border-neutral-900 shadow-md translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "dashboard" ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-600"}`}>
              <LayoutDashboard size={16} />
            </div>
            <span className={activeTab === "dashboard" ? "font-bold tracking-wide" : ""}>Mission Control</span>
          </button>

          <button
            onClick={() => setActiveTab("ledger")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "ledger" 
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-emerald-100 hover:bg-emerald-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "ledger" ? "bg-emerald-500 text-white shadow-sm" : "bg-emerald-100 text-emerald-600"}`}>
              <DollarSign size={16} />
            </div>
            <span className={activeTab === "ledger" ? "font-bold tracking-wide" : ""}>Finance Ledger</span>
          </button>

          <button
            onClick={() => setActiveTab("finance-manager")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "finance-manager" 
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-emerald-100 hover:bg-emerald-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "finance-manager" ? "bg-emerald-500 text-white shadow-sm" : "bg-emerald-100 text-emerald-600"}`}>
              <Coins size={16} />
            </div>
            <span className={activeTab === "finance-manager" ? "font-bold tracking-wide" : ""}>Finance Manager</span>
          </button>

          <button
            onClick={() => setActiveTab("networth")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "networth" 
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-emerald-100 hover:bg-emerald-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "networth" ? "bg-emerald-500 text-white shadow-sm" : "bg-emerald-100 text-emerald-600"}`}>
              <Wallet size={16} />
            </div>
            <span className={activeTab === "networth" ? "font-bold tracking-wide" : ""}>Net Worth</span>
          </button>

          <button
            onClick={() => setActiveTab("businessos")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "businessos" 
                ? "bg-orange-50 text-orange-700 border-orange-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-orange-100 hover:bg-orange-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "businessos" ? "bg-orange-500 text-white shadow-sm" : "bg-orange-100 text-orange-600"}`}>
              <Building size={16} />
            </div>
            <span className={activeTab === "businessos" ? "font-bold tracking-wide" : ""}>Business OS</span>
          </button>
          
          <button
            onClick={() => setActiveTab("business-lab")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "business-lab" 
                ? "bg-orange-50 text-orange-700 border-orange-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-orange-100 hover:bg-orange-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "business-lab" ? "bg-orange-500 text-white shadow-sm" : "bg-orange-100 text-orange-600"}`}>
              <Lightbulb size={16} />
            </div>
            <span className={activeTab === "business-lab" ? "font-bold tracking-wide" : ""}>Business Lab</span>
          </button>

          <button
            onClick={() => setActiveTab("lifeos")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "lifeos" 
                ? "bg-pink-50 text-pink-700 border-pink-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-pink-100 hover:bg-pink-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "lifeos" ? "bg-pink-500 text-white shadow-sm" : "bg-pink-100 text-pink-600"}`}>
              <Heart size={16} />
            </div>
            <span className={activeTab === "lifeos" ? "font-bold tracking-wide" : ""}>Life OS</span>
          </button>

          <button
            onClick={() => setActiveTab("study")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "study" 
                ? "bg-sky-50 text-sky-700 border-sky-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-sky-100 hover:bg-sky-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "study" ? "bg-sky-500 text-white shadow-sm" : "bg-sky-100 text-sky-600"}`}>
              <GraduationCap size={16} />
            </div>
            <span className={activeTab === "study" ? "font-bold tracking-wide" : ""}>Study Center</span>
          </button>

          <button
            onClick={() => setActiveTab("ai")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "ai" 
                ? "bg-purple-50 text-purple-700 border-purple-200 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-purple-100 hover:bg-purple-50/50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "ai" ? "bg-purple-500 text-white shadow-sm" : "bg-purple-100 text-purple-600"}`}>
              <Cpu size={16} />
            </div>
            <span className={activeTab === "ai" ? "font-bold tracking-wide" : ""}>AI CFO Advisor</span>
          </button>

          <button
            onClick={() => setActiveTab("settings")}
            className={`w-full flex items-center gap-[12px] py-3 px-4 rounded-xl text-xs font-sans font-medium text-left transition-all cursor-pointer border ${
              activeTab === "settings" 
                ? "bg-neutral-100 text-neutral-800 border-neutral-300 shadow-sm translate-x-1" 
                : "bg-white text-neutral-500 border-transparent hover:border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            <div className={`w-[28px] h-[28px] shrink-0 flex items-center justify-center rounded-lg ${activeTab === "settings" ? "bg-neutral-800 text-white shadow-sm" : "bg-neutral-100 text-neutral-600"}`}>
              <SettingsIcon size={16} />
            </div>
            <span className={activeTab === "settings" ? "font-bold tracking-wide" : ""}>System Settings</span>
          </button>
        </nav>

        {/* Footer logout & Toggle switcher */}
        <div className="pt-4 border-t border-neutral-100/80 space-y-3">
          <div className="px-3 py-2 bg-neutral-50/50 border border-neutral-150 rounded-xl flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Theme mode</span>
            <div className="flex bg-neutral-200/50 p-0.5 rounded-lg border border-neutral-300/30">
              <button
                onClick={() => setTheme("light")}
                className={`px-2 py-0.5 rounded-md text-[9px] font-bold transition-all cursor-pointer ${
                  theme === "light"
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                Light
              </button>
              <button
                onClick={() => setTheme("midnight")}
                className={`px-2 py-0.5 rounded-md text-[9px] font-bold transition-all cursor-pointer ${
                  theme === "midnight"
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-neutral-500 hover:text-neutral-300"
                }`}
              >
                Deep
              </button>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-[12px] py-2.5 px-4 rounded-xl text-xs font-sans font-medium text-left text-neutral-400 hover:text-red-500 hover:bg-red-50 transition-all cursor-pointer"
          >
            <div className="w-[24px] shrink-0 flex items-center justify-center">
              <LogOut size={20} className="w-[20px] h-[20px]" />
            </div>
            <span>LOCK GATEWAY</span>
          </button>
        </div>
      </aside>

      {/* Main Panel Content Window */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto max-h-screen">
        {loadingData && (
          <div className="bg-neutral-100 border border-neutral-200/60 rounded-xl p-3 mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-neutral-600 text-xs font-mono">
              <RefreshCw className="animate-spin" size={13} />
              <span>SYNCING CURRENT SYSTEM PARAMETERS...</span>
            </div>
          </div>
        )}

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
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === "ledger" && (
          <Transactions userId={user.uid} />
        )}

        {activeTab === "finance-manager" && (
          <FinanceManager userId={user.uid} transactions={transactions} />
        )}

        {activeTab === "networth" && (
          <NetWorth userId={user.uid} transactions={transactions} />
        )}

        {activeTab === "businessos" && (
          <BusinessOS userId={user.uid} />
        )}

        {activeTab === "lifeos" && (
          <LifeOS userId={user.uid} />
        )}

        {activeTab === "ai" && (
          <CFOAdvisor 
            userId={user.uid}
            financialContext={aggregated.financial}
            lifeContext={aggregated.life}
            businessContext={aggregated.business}
          />
        )}

        {activeTab === "business-lab" && (
          <BusinessIdeasLab userId={user.uid} />
        )}

        {activeTab === "study" && (
          <StudyCommandCenter userId={user.uid} />
        )}

        {activeTab === "settings" && (
          <Settings userId={user.uid} onLogout={handleLogout} />
        )}
      </main>

    </div>
  );
}
