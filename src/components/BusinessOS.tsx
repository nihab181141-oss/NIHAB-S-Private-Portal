/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { BusinessLog } from "../types";
import { 
  Building, 
  PlusCircle, 
  Trash2, 
  TrendingUp, 
  DollarSign, 
  Users, 
  Clock, 
  Star,
  RefreshCw,
  Sliders,
  Calendar,
  Layers
} from "lucide-react";
import { motion } from "motion/react";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, SUPPORTED_CURRENCIES } from "../utils/currency";

interface BusinessOSProps {
  userId: string;
}

export default function BusinessOS({ userId }: BusinessOSProps) {
  const { rates, primaryCurrency, inputCurrency } = useCurrency();
  const [logs, setLogs] = useState<BusinessLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Form parameters
  const [date, setDate] = useState(new Date().toISOString().slice(0, 7)); // Year-Month picker as default
  const [revenue, setRevenue] = useState("");
  const [profit, setProfit] = useState("");
  const [burnRate, setBurnRate] = useState("");
  const [runway, setRunway] = useState("");
  const [customers, setCustomers] = useState("");
  const [kpis, setKpis] = useState("");

  const [revenueCurrency, setRevenueCurrency] = useState(inputCurrency);
  const [profitCurrency, setProfitCurrency] = useState(inputCurrency);
  const [burnRateCurrency, setBurnRateCurrency] = useState(inputCurrency);

  useEffect(() => {
    setRevenueCurrency(inputCurrency);
    setProfitCurrency(inputCurrency);
    setBurnRateCurrency(inputCurrency);
  }, [inputCurrency]);

  const collPath = `users/${userId}/businesslogs`;

  // Real-time synchronization
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, "users", userId, "businesslogs"), orderBy("date", "desc"), limit(60));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: BusinessLog[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as BusinessLog);
      });
      setLogs(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, collPath);
    });

    return () => unsubscribe();
  }, [userId]);

  const activeLog = logs[0] || null;

  // Compute stats
  const totalRevenue = logs.length > 0 ? logs.reduce((sum, l) => sum + (l.revenue || 0), 0) : 0;
  const averageMonthlyProfit = logs.length > 0 ? Math.round(logs.reduce((sum, l) => sum + (l.profit || 0), 0) / logs.length) : 0;
  const currentCustomersCount = activeLog ? activeLog.customers : 0;

  const calculatedRunway = activeLog && activeLog.burnRate > 0 
    ? (activeLog.revenue / activeLog.burnRate).toFixed(1) 
    : "0.0";

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    // Use date (YYYY-MM) as document ID to enforce a single monthly business baseline
    const id = date;
    const docRef = doc(db, "users", userId, "businesslogs", id);

    const rawRevenue = parseFloat(revenue) || 0;
    const rawProfit = parseFloat(profit) || 0;
    const rawBurn = parseFloat(burnRate) || 0;

    const rawRevenueConverted = convertAmount(rawRevenue, revenueCurrency, primaryCurrency, rates);
    const rawProfitConverted = convertAmount(rawProfit, profitCurrency, primaryCurrency, rates);
    const rawBurnConverted = convertAmount(rawBurn, burnRateCurrency, primaryCurrency, rates);

    const rawRunway = parseFloat(runway) || (rawBurnConverted > 0 ? Math.round((rawRevenueConverted + rawProfitConverted) / rawBurnConverted) : 0);
    const rawCustomers = parseInt(customers) || 0;

    const fullLog: BusinessLog = {
      id,
      date,
      revenue: rawRevenueConverted,
      profit: rawProfitConverted,
      burnRate: rawBurnConverted,
      runway: rawRunway,
      customers: rawCustomers,
      kpis: kpis.trim(),
      originalCurrencies: {
        revenue: revenueCurrency,
        profit: profitCurrency,
        burnRate: burnRateCurrency
      },
      originalAmounts: {
        revenue: rawRevenue,
        profit: rawProfit,
        burnRate: rawBurn
      },
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(docRef, fullLog);
      // Reset some parameters
      setRevenue("");
      setProfit("");
      setBurnRate("");
      setRunway("");
      setCustomers("");
      setKpis("");
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}/businesslogs/${id}`);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (!window.confirm("Verify: Permanently purge this monthly Business baseline snapshot?")) return;
    try {
      await deleteDoc(doc(db, "users", userId, "businesslogs", logId));
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/businesslogs/${logId}`);
    }
  };

  const populateFields = (log: BusinessLog) => {
    setDate(log.date);
    setRevenue((log.originalAmounts?.revenue ?? log.revenue).toString());
    setProfit((log.originalAmounts?.profit ?? log.profit).toString());
    setBurnRate((log.originalAmounts?.burnRate ?? log.burnRate).toString());
    setRunway(log.runway.toString());
    setCustomers(log.customers.toString());
    setKpis(log.kpis || "");

    setRevenueCurrency(log.originalCurrencies?.revenue ?? primaryCurrency);
    setProfitCurrency(log.originalCurrencies?.profit ?? primaryCurrency);
    setBurnRateCurrency(log.originalCurrencies?.burnRate ?? primaryCurrency);
  };

  return (
    <div id="business-os-dashboard" className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-neutral-800 dark:text-neutral-200 font-sans text-left animate-fade-in max-w-5xl mx-auto pb-12">
      {/* Dynamic Summary Cards */}
      <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Startup Monthly Revenue */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_4px_12px_rgb(0,0,0,0.01)] hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest block font-sans">Active Run Rate (MRR)</span>
            <span className="text-3xl font-bold tracking-tight text-emerald-600 mt-2 block font-sans">
              {formatMoney(activeLog ? activeLog.revenue : 0, primaryCurrency)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-450 dark:text-neutral-500">
            <TrendingUp size={14} className="text-emerald-500" />
            <span>Operational MRR baseline</span>
          </div>
        </div>

        {/* Current Cash Runway */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_4px_12px_rgb(0,0,0,0.01)] hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest block font-sans">Operational Cash Runway</span>
            <span className="text-3xl font-bold tracking-tight text-red-500 mt-2 block font-sans">
              {activeLog ? activeLog.runway : "0.0"} Months
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-450 dark:text-neutral-500">
            <Clock size={14} className="text-red-500" />
            <span>Safe operating runway indicator</span>
          </div>
        </div>

        {/* Active Enterprise Customers */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_4px_12px_rgb(0,0,0,0.01)] hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest block font-sans">Active Clients count</span>
            <span className="text-3xl font-bold tracking-tight text-neutral-905 dark:text-white mt-2 block font-sans">
              {currentCustomersCount.toLocaleString()} clients
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-450 dark:text-neutral-500">
            <Users size={14} />
            <span>Paying workspace nodes</span>
          </div>
        </div>
      </div>

      {/* Main Historical Diary Log & Analytics */}
      <div className="lg:col-span-2 space-y-8">
        {/* Active Business review card */}
        {activeLog && (
          <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 relative overflow-hidden shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left">
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850 pb-3 mb-5">
              <div className="flex items-center gap-1.5">
                <Building size={14} className="text-neutral-450 dark:text-neutral-500" />
                <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-neutral-400 dark:text-neutral-500">OPERATIVE MONTHLY SNAPSHOT ({activeLog.date})</span>
              </div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Surplus: {formatMoney(activeLog.profit, primaryCurrency)}</span>
            </div>
 
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div className="bg-neutral-50 dark:bg-neutral-950/20 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850">
                <span className="text-neutral-450 dark:text-neutral-500 block font-sans">Gross Revenue</span>
                <span className="text-sm font-bold mt-1 block text-neutral-900 dark:text-white font-sans">{formatMoney(activeLog.revenue, primaryCurrency)}</span>
              </div>
              <div className="bg-neutral-50 dark:bg-neutral-950/20 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850">
                <span className="text-neutral-450 dark:text-neutral-500 block font-sans">Operational Profit</span>
                <span className="text-sm font-bold mt-1 block text-emerald-600 dark:text-emerald-400 font-sans">{formatMoney(activeLog.profit, primaryCurrency)}</span>
              </div>
              <div className="bg-neutral-50 dark:bg-neutral-950/20 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850">
                <span className="text-neutral-450 dark:text-neutral-500 block font-sans">Monthly Burn</span>
                <span className="text-sm font-bold mt-1 block text-red-500 dark:text-red-400 font-sans">{formatMoney(activeLog.burnRate, primaryCurrency)}</span>
              </div>
              <div className="bg-neutral-50 dark:bg-neutral-950/20 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850">
                <span className="text-neutral-450 dark:text-neutral-500 block font-sans">Revenue Ratio</span>
                <span className="text-sm font-bold mt-1 block text-neutral-855 dark:text-neutral-200 font-sans">
                  {activeLog.burnRate > 0 ? (activeLog.revenue / activeLog.burnRate).toFixed(1) : "N/A"}x
                </span>
              </div>
            </div>

            {activeLog.kpis && (
              <div className="mt-5 border-t border-neutral-100 dark:border-neutral-850 pt-4">
                <span className="text-[10px] font-mono text-neutral-450 dark:text-neutral-500 uppercase tracking-widest block mb-2 font-bold">Priority Objectives & KPIs</span>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed italic bg-neutral-50 dark:bg-neutral-950/10 border border-neutral-150 dark:border-neutral-850 py-3 px-4 rounded-2xl">
                  "{activeLog.kpis}"
                </p>
              </div>
            )}
          </div>
        )}

        {/* List of historic months */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)]">
          <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850 pb-3.5 mb-4">
            <span className="font-semibold text-xs font-sans tracking-widest uppercase text-neutral-400 dark:text-neutral-505">Historic Performance Logs</span>
            <Calendar size={14} className="text-neutral-400 dark:text-neutral-500" />
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="animate-spin text-neutral-400" size={18} />
              <span className="text-xs text-neutral-400 font-mono">LOADING BUSINESS STATS...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400 dark:text-neutral-505 font-mono">
              NO BUSINESS PERFORMANCE snapshotted.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-850 max-h-[320px] overflow-y-auto pr-1.5 custom-scrollbar">
              {logs.map((log) => (
                <div key={log.id} className="py-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-850/30 px-3 rounded-2xl transition-colors group">
                  <div className="flex items-center gap-3.5">
                    <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500">{log.date}</span>
                    <div>
                      <span className="text-xs font-bold text-neutral-900 dark:text-white block">Monthly Performance Overview</span>
                      <span className="text-[11px] font-sans text-neutral-450 dark:text-neutral-500 block mt-0.5">MRR: {formatMoney(log.revenue, primaryCurrency)} • Profit: {formatMoney(log.profit, primaryCurrency)} • Clients: {log.customers}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`text-[9px] font-sans font-bold py-1 px-2.5 rounded-lg border uppercase tracking-wider ${
                      log.profit >= log.burnRate 
                        ? "bg-emerald-50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-950/30 text-emerald-600 dark:text-emerald-400" 
                        : "bg-neutral-50 dark:bg-neutral-850 border-neutral-200 dark:border-neutral-800 text-neutral-500"
                    }`}>
                      {log.profit >= log.burnRate ? "Net Positive" : "Breakeven"}
                    </span>
                    <button
                      onClick={() => populateFields(log)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-semibold border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-850 px-2.5 py-1.5 rounded-xl hover:border-neutral-400 dark:hover:border-neutral-700 text-neutral-600 dark:text-neutral-300 cursor-pointer shadow-sm"
                    >
                      RESTORE
                    </button>
                    <button
                      onClick={() => handleDeleteLog(log.id)}
                      className="text-neutral-400 hover:text-red-500 dark:text-neutral-505 dark:hover:text-red-400 p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Entry Form sidebar */}
      <div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 sticky top-6 shadow-[0_4px_12px_rgb(0,0,0,0.01)]">
          <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850 pb-3.5 mb-5">
            <span className="font-semibold text-xs font-sans tracking-widest uppercase text-neutral-400 dark:text-neutral-505">Insert Business Snapshot</span>
            <Sliders size={14} className="text-neutral-400 dark:text-neutral-500" />
          </div>

          <form onSubmit={handleSaveLog} className="space-y-4 text-xs font-sans text-left">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Calendar Month Picker</label>
              <input
                type="month"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 px-3.5 text-neutral-800 dark:text-white focus:border-neutral-400 dark:focus:border-neutral-700 outline-none font-sans shadow-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wide font-medium">Gross Revenue MRR ($)</label>
                <select
                  value={revenueCurrency}
                  onChange={(e) => setRevenueCurrency(e.target.value)}
                  className="text-[9px] font-mono text-neutral-405 dark:text-neutral-450 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                </select>
              </div>
              <input
                type="number"
                required
                value={revenue}
                onChange={(e) => setRevenue(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-2.5 px-3 text-neutral-800 dark:text-white text-xs font-semibold outline-none focus:border-neutral-450 shadow-xs"
              />
              {parseFloat(revenue) > 0 && revenueCurrency !== primaryCurrency && (
                <span className="text-[8.5px] font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5 text-right leading-none">
                  ≈ {formatMoney(convertAmount(parseFloat(revenue), revenueCurrency, primaryCurrency, rates), primaryCurrency)}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wide font-medium">Operational Net Profit ($)</label>
                <select
                  value={profitCurrency}
                  onChange={(e) => setProfitCurrency(e.target.value)}
                  className="text-[9px] font-mono text-neutral-405 dark:text-neutral-450 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                </select>
              </div>
              <input
                type="number"
                required
                value={profit}
                onChange={(e) => setProfit(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-2.5 px-3 text-neutral-800 dark:text-white text-xs font-semibold outline-none focus:border-neutral-450 shadow-xs"
              />
              {parseFloat(profit) > 0 && profitCurrency !== primaryCurrency && (
                <span className="text-[8.5px] font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5 text-right leading-none">
                  ≈ {formatMoney(convertAmount(parseFloat(profit), profitCurrency, primaryCurrency, rates), primaryCurrency)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-405 dark:text-neutral-500 tracking-wide font-medium">Burn Rate ($)</label>
                  <select
                    value={burnRateCurrency}
                    onChange={(e) => setBurnRateCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-405 dark:text-neutral-450 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700 dark:hover:text-neutral-200 font-sans"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <input
                  type="number"
                  value={burnRate}
                  onChange={(e) => setBurnRate(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-2.5 px-3 text-neutral-800 dark:text-white text-xs font-semibold outline-none focus:border-neutral-450 shadow-xs"
                />
                {parseFloat(burnRate) > 0 && burnRateCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5 text-right leading-none">
                    ≈ {formatMoney(convertAmount(parseFloat(burnRate), burnRateCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono uppercase text-neutral-405 dark:text-neutral-500 tracking-wide font-medium">Runway (Mo)</label>
                <input
                  type="number"
                  value={runway}
                  onChange={(e) => setRunway(e.target.value)}
                  placeholder="e.g. 18"
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-2.5 px-3 text-neutral-800 dark:text-white text-xs font-semibold outline-none focus:border-neutral-450 shadow-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[9px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wide font-medium">Active Paying Clients (count)</label>
              <input
                type="number"
                value={customers}
                onChange={(e) => setCustomers(e.target.value)}
                placeholder="e.g. 250"
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 px-3.5 text-neutral-855 dark:text-white text-xs font-semibold outline-none focus:border-neutral-450 shadow-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">KPI Objectives & Milestones</label>
              <textarea
                value={kpis}
                onChange={(e) => setKpis(e.target.value)}
                placeholder="Launch SaaS beta, increase client conversions by 15%..."
                rows={3}
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 px-3.5 text-neutral-850 dark:text-white focus:border-neutral-400 dark:focus:border-neutral-700 outline-none text-xs shadow-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-semibold py-3 px-4 rounded-xl text-center uppercase tracking-wider block shadow-sm cursor-pointer transition-all mt-6 border border-transparent dark:border-neutral-700/50"
            >
              Deploy Business Snapshot
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
