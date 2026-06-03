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
    <div id="business-os-dashboard" className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-neutral-800 font-sans text-left">
      {/* Dynamic Summary Cards */}
      <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Startup Monthly Revenue */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Active Run Rate (MRR)</span>
            <span className="text-3xl font-extrabold text-emerald-600 mt-2 block">
              {formatMoney(activeLog ? activeLog.revenue : 0, primaryCurrency)}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-emerald-500">
            <TrendingUp size={14} />
            <span>Operational income flow ({primaryCurrency})</span>
          </div>
        </div>

        {/* Current Cash Runway */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Operational Cash Runway</span>
            <span className="text-3xl font-extrabold text-[#d23f3f] mt-2 block">
              {activeLog ? activeLog.runway : "0.0"} months
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-red-500">
            <Clock size={14} />
            <span>Safe operating runway</span>
          </div>
        </div>

        {/* Active Enterprise Customers */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Active Customer Network</span>
            <span className="text-3xl font-extrabold text-neutral-900 mt-2 block">
              {currentCustomersCount.toLocaleString()} clients
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs font-medium text-neutral-500 font-sans">
            <Users size={14} />
            <span>Paying user accounts</span>
          </div>
        </div>
      </div>

      {/* Main Historical Diary Log & Analytics */}
      <div className="lg:col-span-2 space-y-6">
        {/* Active Business review card */}
        {activeLog && (
          <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 mb-4">
              <div className="flex items-center gap-1.5">
                <Building size={15} className="text-neutral-500" />
                <span className="text-xs font-mono uppercase tracking-wider font-bold text-neutral-400">FOUNDER OPERATIVE SNAPSHOT ({activeLog.date})</span>
              </div>
              <span className="text-xs font-bold text-emerald-600">Surplus: {formatMoney(activeLog.profit, primaryCurrency)}</span>
            </div>
 
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block font-sans">Gross Revenue</span>
                <span className="text-sm font-bold mt-1 block text-neutral-900 font-sans">{formatMoney(activeLog.revenue, primaryCurrency)}</span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block font-sans">Operational Profit</span>
                <span className="text-sm font-bold mt-1 block text-emerald-600 font-sans">{formatMoney(activeLog.profit, primaryCurrency)}</span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block font-sans">Monthly Burn</span>
                <span className="text-sm font-bold mt-1 block text-[#d23f3f] font-sans">{formatMoney(activeLog.burnRate, primaryCurrency)}</span>
              </div>
              <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150">
                <span className="text-neutral-450 block font-sans">Surplus Multiplier</span>
                <span className="text-sm font-bold mt-1 block text-neutral-800 font-sans">
                  {activeLog.burnRate > 0 ? (activeLog.revenue / activeLog.burnRate).toFixed(1) : "N/A"}x
                </span>
              </div>
            </div>

            {activeLog.kpis && (
              <div className="mt-4 border-t border-neutral-100 pt-4">
                <span className="text-[10px] font-mono text-neutral-450 uppercase tracking-widest block mb-2">Priority Startup Objectives (KPIs)</span>
                <p className="text-xs text-neutral-600 leading-relaxed italic bg-neutral-50 border border-neutral-150 py-2.5 px-3.5 rounded-2xl">
                  "{activeLog.kpis}"
                </p>
              </div>
            )}
          </div>
        )}

        {/* List of historic months */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-4">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400">Historic Performance Logs</span>
            <Calendar size={15} className="text-neutral-400" />
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="animate-spin text-neutral-400" size={20} />
              <span className="text-xs text-neutral-400 font-mono">LOADING BUSINESS STATS...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400 font-mono">
              NO BUSINESS PERFORMANCE MONTHLY SNAPSHOTS RECORDED YET.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {logs.map((log) => (
                <div key={log.id} className="py-4 flex items-center justify-between hover:bg-neutral-50 px-2 rounded-2xl transition-colors group">
                  <div className="flex items-center gap-3.5">
                    <span className="text-xs font-mono text-neutral-400">{log.date}</span>
                    <div>
                      <span className="text-sm font-semibold text-neutral-850 block">Monthly Operative Overview</span>
                      <span className="text-[11px] font-sans text-neutral-450 block mt-0.5">MRR: {formatMoney(log.revenue, primaryCurrency)} • Profit: {formatMoney(log.profit, primaryCurrency)} • Clients: {log.customers}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className={`text-[10px] font-sans font-bold py-1 px-3 rounded-lg border uppercase tracking-wider ${
                      log.profit >= log.burnRate 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-600" 
                        : "bg-neutral-100 border-neutral-200 text-neutral-600"
                    }`}>
                      {log.profit >= log.burnRate ? "Net Positive" : "Breakeven/Burn"}
                    </span>
                    <button
                      onClick={() => populateFields(log)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-sans border border-neutral-200 bg-white px-2.5 py-1 rounded-xl hover:border-neutral-400 text-neutral-600 font-medium cursor-pointer shadow-sm"
                    >
                      RESTORE
                    </button>
                    <button
                      onClick={() => handleDeleteLog(log.id)}
                      className="text-neutral-400 hover:text-red-500 p-1.5 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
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
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 sticky top-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-4">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400 uppercase">Insert Business Snapshot</span>
            <Sliders size={14} className="text-neutral-400" />
          </div>

          <form onSubmit={handleSaveLog} className="space-y-4 text-xs font-sans">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">Calendar Month Picker</label>
              <input
                type="month"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 focus:border-neutral-400 outline-none font-sans"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Gross Revenue MRR ($)</label>
              <input
                type="number"
                required
                value={revenue}
                onChange={(e) => setRevenue(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Operational Net Profit ($)</label>
              <input
                type="number"
                required
                value={profit}
                onChange={(e) => setProfit(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono uppercase text-neutral-405 tracking-wide font-medium">Burn Rate ($/mo)</label>
                <input
                  type="number"
                  value={burnRate}
                  onChange={(e) => setBurnRate(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[9px] font-mono uppercase text-neutral-405 tracking-wide font-medium">Runway (Months)</label>
                <input
                  type="number"
                  value={runway}
                  onChange={(e) => setRunway(e.target.value)}
                  placeholder="e.g. 18"
                  className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Active Paying Clients (count)</label>
              <input
                type="number"
                value={customers}
                onChange={(e) => setCustomers(e.target.value)}
                placeholder="e.g. 250"
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 text-xs font-semibold outline-none focus:border-neutral-400"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">KPI Objectives & Milestones</label>
              <textarea
                value={kpis}
                onChange={(e) => setKpis(e.target.value)}
                placeholder="Launch SaaS beta, increase client conversions by 15%..."
                rows={3}
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-850 focus:border-neutral-400 outline-none text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#828282] hover:bg-[#6c6c6c] text-white font-bold py-3 px-4 rounded-xl text-center uppercase tracking-wider block shadow-sm cursor-pointer transition-colors mt-6"
            >
              Deploy Business Snapshot
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
