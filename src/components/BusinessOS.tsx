/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { BusinessLog } from "../types";
import {
  subscribeCollection,
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import {
  Building,
  Trash2,
  TrendingUp,
  Users,
  Clock,
  Sliders,
  Calendar,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, SUPPORTED_CURRENCIES } from "../utils/currency";

export default function BusinessOS() {
  const { rates, primaryCurrency, inputCurrency } = useCurrency();
  const [logs, setLogs] = useState<BusinessLog[]>([]);
  const [savedNotice, setSavedNotice] = useState(false);

  // Form parameters
  const [date, setDate] = useState(new Date().toISOString().slice(0, 7));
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

  useEffect(() => {
    const unsub = subscribeCollection("businesslogs", (items) => {
      setLogs(items.slice(0, 60));
    });
    return () => unsub();
  }, []);

  const activeLog = logs[0] || null;
  const currentCustomersCount = activeLog ? activeLog.customers : 0;

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    const rawRevenue = parseFloat(revenue) || 0;
    const rawProfit = parseFloat(profit) || 0;
    const rawBurn = parseFloat(burnRate) || 0;

    const rawRevenueConverted = convertAmount(rawRevenue, revenueCurrency, primaryCurrency, rates);
    const rawProfitConverted = convertAmount(rawProfit, profitCurrency, primaryCurrency, rates);
    const rawBurnConverted = convertAmount(rawBurn, burnRateCurrency, primaryCurrency, rates);

    const rawRunway =
      parseFloat(runway) ||
      (rawBurnConverted > 0 ? Math.round((rawRevenueConverted + rawProfitConverted) / rawBurnConverted) : 0);
    const rawCustomers = parseInt(customers) || 0;

    const fullLog: BusinessLog = {
      id: date,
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
        burnRate: burnRateCurrency,
      },
      originalAmounts: {
        revenue: rawRevenue,
        profit: rawProfit,
        burnRate: rawBurn,
      },
      updatedAt: new Date().toISOString(),
    };

    saveCollectionItem("businesslogs", fullLog);
    setRevenue("");
    setProfit("");
    setBurnRate("");
    setRunway("");
    setCustomers("");
    setKpis("");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  const handleDeleteLog = (logId: string) => {
    if (!window.confirm("Permanently delete this monthly business snapshot?")) return;
    deleteCollectionItem("businesslogs", logId);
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
    <div id="business-os-dashboard" className="space-y-6 text-left max-w-6xl mx-auto pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-[30px] sm:text-[34px] font-semibold tracking-[-0.03em] leading-[1.08] text-ink">
            Business OS
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Monthly recurring revenue, burn rate, cash runway, and active clients.
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-positive bg-positive-bg px-3.5 py-2 rounded-2xl self-start">
            <CheckCircle2 size={14} />
            <span>Business snapshot saved</span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="os-card-white p-6 flex flex-col justify-between min-h-[136px]">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <TrendingUp size={15} className="text-ink" />
            Active MRR
          </span>
          <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums mt-4">
            {formatMoney(activeLog ? activeLog.revenue : 0, primaryCurrency)}
          </span>
          <p className="text-xs text-ink-muted mt-2">Monthly recurring revenue</p>
        </div>

        <div className="os-card-sage p-6 flex flex-col justify-between min-h-[136px]">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <Clock size={15} className="text-ink" />
            Cash Runway
          </span>
          <div className="flex items-baseline gap-1.5 mt-4">
            <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums">
              {activeLog ? activeLog.runway : "0.0"}
            </span>
            <span className="text-sm text-ink-muted">months</span>
          </div>
          <p className="text-xs text-ink-muted mt-2">Operating buffer at current burn</p>
        </div>

        <div className="os-card-sage p-6 flex flex-col justify-between min-h-[136px]">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <Users size={15} className="text-ink" />
            Active Clients
          </span>
          <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums mt-4">
            {currentCustomersCount.toLocaleString()}
          </span>
          <p className="text-xs text-ink-muted mt-2">Paying accounts logged</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Snapshot & History */}
        <div className="lg:col-span-2 space-y-5">
          {activeLog && (
            <div className="os-card-white p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <Building size={16} className="text-ink" />
                  <div>
                    <h2 className="text-[17px] font-semibold text-ink">
                      Monthly Snapshot
                    </h2>
                    <p className="text-xs text-ink-muted tabular-nums">{activeLog.date}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold bg-positive-bg text-positive px-3 py-1.5 rounded-full tabular-nums">
                  Profit: {formatMoney(activeLog.profit, primaryCurrency)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Revenue</span>
                  <span className="text-sm font-semibold text-ink mt-1 block tabular-nums">
                    {formatMoney(activeLog.revenue, primaryCurrency)}
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Net Profit</span>
                  <span className="text-sm font-semibold text-positive mt-1 block tabular-nums">
                    {formatMoney(activeLog.profit, primaryCurrency)}
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Monthly Burn</span>
                  <span className="text-sm font-semibold text-negative mt-1 block tabular-nums">
                    {formatMoney(activeLog.burnRate, primaryCurrency)}
                  </span>
                </div>
                <div className="os-card-sage-soft p-4">
                  <span className="text-xs text-ink-secondary block">Rev / Burn</span>
                  <span className="text-sm font-semibold text-ink mt-1 block tabular-nums">
                    {activeLog.burnRate > 0
                      ? `${(activeLog.revenue / activeLog.burnRate).toFixed(1)}x`
                      : "N/A"}
                  </span>
                </div>
              </div>

              {activeLog.kpis && (
                <div className="mt-5 pt-4 border-t border-divider">
                  <span className="text-xs font-medium text-ink-secondary block mb-2">
                    Priority Objectives & KPIs
                  </span>
                  <p className="text-sm text-ink-secondary leading-relaxed bg-input p-4 rounded-2xl">
                    "{activeLog.kpis}"
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Historic Months */}
          <div className="os-card-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-semibold text-ink">Historic Performance</h2>
                <span className="text-xs font-semibold bg-ink text-card px-2 py-0.5 rounded-full tabular-nums">
                  {logs.length}
                </span>
              </div>
              <Calendar size={16} className="text-ink-muted" />
            </div>

            {logs.length === 0 ? (
              <div className="py-12 text-center text-sm text-ink-muted">
                No business snapshots recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="os-row-sage px-4 py-3.5 flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink tabular-nums">
                          {log.date}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            log.profit >= log.burnRate
                              ? "bg-positive-bg text-positive"
                              : "bg-card text-ink-secondary"
                          }`}
                        >
                          {log.profit >= log.burnRate ? "Net Positive" : "Breakeven"}
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary mt-0.5 truncate tabular-nums">
                        MRR {formatMoney(log.revenue, primaryCurrency)} · Profit{" "}
                        {formatMoney(log.profit, primaryCurrency)} · {log.customers} clients
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => populateFields(log)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink bg-card hover:bg-sage px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
                        title="Load into form"
                      >
                        <RotateCcw size={12} />
                        <span className="hidden sm:inline">Load</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(log.id)}
                        className="p-1.5 text-ink-muted hover:text-negative hover:bg-negative-bg rounded-xl transition-colors cursor-pointer"
                        title="Delete snapshot"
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

        {/* Right: Monthly Entry Form */}
        <div>
          <div className="os-card-white p-6 lg:sticky lg:top-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[17px] font-semibold text-ink">Record Month</h2>
              <Sliders size={16} className="text-ink-muted" />
            </div>

            <form onSubmit={handleSaveLog} className="space-y-4 text-sm">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink-secondary">Month</label>
                <input
                  type="month"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-ink-secondary">
                    Gross Revenue (MRR)
                  </label>
                  <select
                    value={revenueCurrency}
                    onChange={(e) => setRevenueCurrency(e.target.value)}
                    className="text-xs font-semibold text-ink-secondary bg-transparent outline-none cursor-pointer"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="number"
                  required
                  value={revenue}
                  onChange={(e) => setRevenue(e.target.value)}
                  placeholder="0.00"
                  className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                />
                {parseFloat(revenue) > 0 && revenueCurrency !== primaryCurrency && (
                  <span className="text-[11px] text-positive block text-right tabular-nums">
                    ≈{" "}
                    {formatMoney(
                      convertAmount(parseFloat(revenue), revenueCurrency, primaryCurrency, rates),
                      primaryCurrency
                    )}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-ink-secondary">Net Profit</label>
                  <select
                    value={profitCurrency}
                    onChange={(e) => setProfitCurrency(e.target.value)}
                    className="text-xs font-semibold text-ink-secondary bg-transparent outline-none cursor-pointer"
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="number"
                  required
                  value={profit}
                  onChange={(e) => setProfit(e.target.value)}
                  placeholder="0.00"
                  className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                />
                {parseFloat(profit) > 0 && profitCurrency !== primaryCurrency && (
                  <span className="text-[11px] text-positive block text-right tabular-nums">
                    ≈{" "}
                    {formatMoney(
                      convertAmount(parseFloat(profit), profitCurrency, primaryCurrency, rates),
                      primaryCurrency
                    )}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-ink-secondary">Burn Rate</label>
                    <select
                      value={burnRateCurrency}
                      onChange={(e) => setBurnRateCurrency(e.target.value)}
                      className="text-[11px] font-semibold text-ink-secondary bg-transparent outline-none cursor-pointer"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="number"
                    value={burnRate}
                    onChange={(e) => setBurnRate(e.target.value)}
                    placeholder="0.00"
                    className="os-input w-full py-2.5 px-3 text-sm font-medium tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Runway (mo)
                  </label>
                  <input
                    type="number"
                    value={runway}
                    onChange={(e) => setRunway(e.target.value)}
                    placeholder="18"
                    className="os-input w-full py-2.5 px-3 text-sm font-medium tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink-secondary">
                  Active Paying Clients
                </label>
                <input
                  type="number"
                  value={customers}
                  onChange={(e) => setCustomers(e.target.value)}
                  placeholder="e.g. 25"
                  className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink-secondary">
                  KPI Objectives & Milestones
                </label>
                <textarea
                  value={kpis}
                  onChange={(e) => setKpis(e.target.value)}
                  placeholder="Launch beta, grow conversion rate by 15%..."
                  rows={3}
                  className="os-input w-full py-2.5 px-3.5 text-sm resize-y"
                />
              </div>

              <button
                type="submit"
                className="os-btn-primary w-full py-3 px-4 text-sm font-semibold cursor-pointer"
              >
                Save Business Snapshot
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
