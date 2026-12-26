/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { BusinessLog } from "../types";
import {
  subscribeCollection,
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import {
  BusinessDefinition,
  BusinessLogoBadge,
  subscribeBusinesses,
  getBusinessById,
  resolveBusinessName,
} from "../config/businesses";
import ManageBusinessesModal from "./ManageBusinessesModal";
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
  Layers,
  Plus,
} from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, SUPPORTED_CURRENCIES } from "../utils/currency";

type BusinessFilter = "all" | string;

export default function BusinessOS() {
  const { rates, primaryCurrency, inputCurrency, setSystemCurrencies } = useCurrency();
  const [businesses, setBusinesses] = useState<BusinessDefinition[]>([]);
  const [logs, setLogs] = useState<BusinessLog[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<BusinessFilter>("all");
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Form parameters
  const [businessId, setBusinessId] = useState<string>("");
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
    const unsubBiz = subscribeBusinesses((list) => {
      setBusinesses(list);
      setBusinessId((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        return list[0]?.id || "";
      });
    });
    const unsubLogs = subscribeCollection("businesslogs", (items) => {
      setLogs(items.slice(0, 120));
    });
    return () => {
      unsubBiz();
      unsubLogs();
    };
  }, []);

  const flashNotice = (message: string) => {
    setSavedNotice(message);
    setTimeout(() => setSavedNotice(null), 2800);
  };

  const getLogValue = (log: BusinessLog, field: "revenue" | "profit" | "burnRate") => {
    const origAmt = log.originalAmounts?.[field];
    const origCur = log.originalCurrencies?.[field];
    if (origAmt !== undefined && origCur) {
      return convertAmount(origAmt, origCur, primaryCurrency, rates);
    }
    return log[field] || 0;
  };

  // Pick the latest entry per business for summary & All Businesses aggregation
  const latestByBusiness = useMemo(() => {
    const map = new Map<string, BusinessLog>();
    logs.forEach((log) => {
      const key = log.businessId || businesses[0]?.id || "__default__";
      const existing = map.get(key);
      if (
        !existing ||
        log.date > existing.date ||
        (log.date === existing.date && (log.updatedAt || "") > (existing.updatedAt || ""))
      ) {
        map.set(key, log);
      }
    });
    return map;
  }, [logs, businesses]);

  const filteredLogs = useMemo(() => {
    const sorted = [...logs].sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.updatedAt || "").localeCompare(a.updatedAt || "");
    });
    if (selectedFilter === "all") return sorted;
    return sorted.filter((log) => (log.businessId || "") === selectedFilter);
  }, [logs, selectedFilter]);

  const summary = useMemo(() => {
    if (selectedFilter === "all") {
      const activeList = Array.from(latestByBusiness.values());
      const totalRev = activeList.reduce((sum, l) => sum + getLogValue(l, "revenue"), 0);
      const totalProfit = activeList.reduce((sum, l) => sum + getLogValue(l, "profit"), 0);
      const totalBurn = activeList.reduce((sum, l) => sum + getLogValue(l, "burnRate"), 0);
      const totalClients = activeList.reduce((sum, l) => sum + (l.customers || 0), 0);
      const maxRunway =
        activeList.length > 0 ? Math.max(...activeList.map((l) => l.runway || 0)) : 0;
      return {
        revenue: totalRev,
        profit: totalProfit,
        burnRate: totalBurn,
        customers: totalClients,
        runway: maxRunway,
        activeLog: filteredLogs[0] || null,
        count: activeList.length,
      };
    }

    const latest = latestByBusiness.get(selectedFilter) || null;
    return {
      revenue: latest ? getLogValue(latest, "revenue") : 0,
      profit: latest ? getLogValue(latest, "profit") : 0,
      burnRate: latest ? getLogValue(latest, "burnRate") : 0,
      customers: latest ? latest.customers : 0,
      runway: latest ? latest.runway : 0,
      activeLog: latest,
      count: filteredLogs.length,
    };
  }, [selectedFilter, latestByBusiness, filteredLogs, primaryCurrency, rates]);

  const handleSelectBusinessCard = (targetId: string) => {
    // Tapping the currently active business card returns to All Businesses combined view
    if (selectedFilter === targetId) {
      setSelectedFilter("all");
    } else {
      setSelectedFilter(targetId);
      setBusinessId(targetId);
    }
  };

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !businessId) return;

    const biz = getBusinessById(businessId, businesses);
    const bizName = biz?.name || resolveBusinessName(businessId, undefined, businesses);

    const rawRevenue = parseFloat(revenue) || 0;
    const rawProfit = parseFloat(profit) || 0;
    const rawBurn = parseFloat(burnRate) || 0;

    const rawRevenueConverted = convertAmount(rawRevenue, revenueCurrency, primaryCurrency, rates);
    const rawProfitConverted = convertAmount(rawProfit, profitCurrency, primaryCurrency, rates);
    const rawBurnConverted = convertAmount(rawBurn, burnRateCurrency, primaryCurrency, rates);

    const rawRunway =
      parseFloat(runway) ||
      (rawBurnConverted > 0
        ? Math.round((rawRevenueConverted + rawProfitConverted) / rawBurnConverted)
        : 0);
    const rawCustomers = parseInt(customers) || 0;

    const fullLog: BusinessLog = {
      id: `${businessId}_${date}`,
      date,
      businessId,
      businessName: bizName,
      businessLogoUrl: biz?.logoUrl,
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
    flashNotice(`${bizName} (${date}) saved`);
  };

  const handleDeleteLog = (logId: string) => {
    if (!window.confirm("Permanently delete this monthly business snapshot?")) return;
    deleteCollectionItem("businesslogs", logId);
  };

  const populateFields = (log: BusinessLog) => {
    setBusinessId(log.businessId || businesses[0]?.id || "");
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

  const activeFilterBiz =
    selectedFilter !== "all" ? getBusinessById(selectedFilter, businesses) : undefined;
  const selectedFormBiz = getBusinessById(businessId, businesses) || businesses[0];

  return (
    <div id="business-os-dashboard" className="space-y-5 sm:space-y-6 text-left w-full pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            Business OS
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Track revenue, profit, burn rate, and clients for each business separately or combined.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
          {savedNotice && (
            <div className="inline-flex items-center gap-2 text-xs font-medium text-positive bg-positive-bg px-3.5 py-2 rounded-2xl">
              <CheckCircle2 size={14} />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Business Portfolio Selector & Manage Entry Button */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {/* Selected target button: opens Manage Businesses modal (add new, rename, PostImage logo) */}
        <button
          type="button"
          onClick={() => setManageModalOpen(true)}
          className={`p-4 sm:p-5 rounded-[24px] text-left transition-all cursor-pointer flex items-center gap-3.5 min-w-0 overflow-hidden group ${
            selectedFilter === "all"
              ? "bg-nav text-white shadow-[var(--shadow-soft)]"
              : "bg-sage-soft text-ink hover:bg-sage"
          }`}
          title="Tap to add a new business or edit names & logos"
        >
          <div
            className={`h-12 w-12 min-w-[48px] rounded-[14px] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              selectedFilter === "all" ? "bg-white text-[#111312]" : "bg-card text-ink"
            }`}
          >
            <Layers size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold truncate">All Businesses</div>
            <div
              className={`text-xs truncate mt-0.5 tabular-nums ${
                selectedFilter === "all" ? "text-white/65" : "text-ink-secondary"
              }`}
            >
              {businesses.length} brands · Tap to add or edit
            </div>
          </div>
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
              selectedFilter === "all"
                ? "bg-white/15 text-white group-hover:bg-white/25"
                : "bg-card text-ink group-hover:bg-ink group-hover:text-card"
            }`}
          >
            <Plus size={15} strokeWidth={2.4} />
          </span>
        </button>

        {businesses.map((biz) => {
          const active = selectedFilter === biz.id;
          const bizLatest = latestByBusiness.get(biz.id);
          const bizRev = bizLatest ? getLogValue(bizLatest, "revenue") : 0;

          return (
            <button
              key={biz.id}
              type="button"
              onClick={() => handleSelectBusinessCard(biz.id)}
              className={`p-4 sm:p-5 rounded-[24px] text-left transition-all cursor-pointer flex items-center gap-3.5 min-w-0 overflow-hidden ${
                active
                  ? "bg-nav text-white shadow-[var(--shadow-soft)]"
                  : "bg-card text-ink hover:bg-sage-soft shadow-[var(--shadow-card)]"
              }`}
              title={
                active
                  ? `Showing ${biz.name} — tap again for All Businesses`
                  : `Filter by ${biz.name}`
              }
            >
              <BusinessLogoBadge business={biz} active={active} size="md" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{biz.name}</div>
                <div
                  className={`text-xs truncate mt-0.5 tabular-nums ${
                    active ? "text-white/65" : "text-ink-secondary"
                  }`}
                >
                  {bizLatest
                    ? `MRR ${formatMoney(bizRev, primaryCurrency)} · ${bizLatest.customers} clients`
                    : `${biz.logoUrl ? "Logo active" : biz.tagline} · No logs yet`}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="os-card-white p-4 sm:p-6 flex flex-col justify-between min-h-[120px] sm:min-h-[136px] min-w-0 overflow-hidden">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <TrendingUp size={15} className="text-ink shrink-0" />
            {selectedFilter === "all"
              ? "Combined MRR"
              : `${activeFilterBiz?.name || "Business"} MRR`}
          </span>
          <span className="os-kpi text-[clamp(1.45rem,4.6vw,2rem)] text-ink break-words mt-3 sm:mt-4">
            {formatMoney(summary.revenue, primaryCurrency)}
          </span>
          <p className="text-xs text-ink-muted mt-2">
            {selectedFilter === "all"
              ? "Sum of latest month per business"
              : "Latest monthly recurring revenue"}
          </p>
        </div>

        <div className="os-card-sage p-4 sm:p-6 flex flex-col justify-between min-h-[120px] sm:min-h-[136px] min-w-0 overflow-hidden">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <Clock size={15} className="text-ink shrink-0" />
            Cash Runway
          </span>
          <div className="flex items-baseline gap-1.5 mt-3 sm:mt-4 flex-wrap">
            <span className="os-kpi text-[clamp(1.45rem,4.6vw,2rem)] text-ink">
              {summary.runway || "0.0"}
            </span>
            <span className="text-xs sm:text-sm text-ink-muted">months</span>
          </div>
          <p className="text-xs text-ink-muted mt-2">Operating buffer at current burn</p>
        </div>

        <div className="os-card-sage p-4 sm:p-6 flex flex-col justify-between min-h-[120px] sm:min-h-[136px] min-w-0 overflow-hidden">
          <span className="text-sm font-medium text-ink-secondary flex items-center gap-2">
            <Users size={15} className="text-ink shrink-0" />
            Active Clients
          </span>
          <span className="os-kpi text-[clamp(1.45rem,4.6vw,2rem)] text-ink mt-3 sm:mt-4">
            {summary.customers.toLocaleString()}
          </span>
          <p className="text-xs text-ink-muted mt-2">Paying accounts logged</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Snapshot & History */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          {summary.activeLog && (
            <div className="os-card-white p-4 sm:p-6 min-w-0 overflow-hidden">
              <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedFilter === "all" && !summary.activeLog.businessId ? (
                    <Building size={18} className="text-ink shrink-0" />
                  ) : (
                    <BusinessLogoBadge
                      business={getBusinessById(
                        selectedFilter === "all" ? summary.activeLog.businessId : selectedFilter,
                        businesses
                      )}
                      fallbackName={summary.activeLog.businessName}
                      fallbackLogoUrl={summary.activeLog.businessLogoUrl}
                      size="sm"
                    />
                  )}
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-semibold text-ink truncate">
                      {selectedFilter === "all"
                        ? "Combined Monthly Snapshot"
                        : `${
                            activeFilterBiz?.name ||
                            resolveBusinessName(
                              summary.activeLog.businessId,
                              summary.activeLog.businessName,
                              businesses
                            )
                          } Snapshot`}
                    </h2>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {selectedFilter === "all"
                        ? `Latest entries across ${latestByBusiness.size} business${
                            latestByBusiness.size === 1 ? "" : "es"
                          }`
                        : summary.activeLog.date}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold bg-positive-bg text-positive px-3 py-1.5 rounded-full tabular-nums break-words">
                  Profit: {formatMoney(summary.profit, primaryCurrency)}
                </span>
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="os-card-sage-soft p-3.5 sm:p-4 min-w-0 overflow-hidden">
                  <span className="text-xs text-ink-secondary block">Revenue</span>
                  <span className="text-sm font-semibold text-ink mt-1 block tabular-nums break-words">
                    {formatMoney(summary.revenue, primaryCurrency)}
                  </span>
                </div>
                <div className="os-card-sage-soft p-3.5 sm:p-4 min-w-0 overflow-hidden">
                  <span className="text-xs text-ink-secondary block">Net Profit</span>
                  <span className="text-sm font-semibold text-positive mt-1 block tabular-nums break-words">
                    {formatMoney(summary.profit, primaryCurrency)}
                  </span>
                </div>
                <div className="os-card-sage-soft p-3.5 sm:p-4 min-w-0 overflow-hidden">
                  <span className="text-xs text-ink-secondary block">Monthly Burn</span>
                  <span className="text-sm font-semibold text-negative mt-1 block tabular-nums break-words">
                    {formatMoney(summary.burnRate, primaryCurrency)}
                  </span>
                </div>
                <div className="os-card-sage-soft p-3.5 sm:p-4 min-w-0 overflow-hidden">
                  <span className="text-xs text-ink-secondary block">Rev / Burn</span>
                  <span className="text-sm font-semibold text-ink mt-1 block tabular-nums">
                    {summary.burnRate > 0
                      ? `${(summary.revenue / summary.burnRate).toFixed(1)}x`
                      : "N/A"}
                  </span>
                </div>
              </div>

              {selectedFilter !== "all" && summary.activeLog.kpis && (
                <div className="mt-5 pt-4 border-t border-divider">
                  <span className="text-xs font-medium text-ink-secondary block mb-2">
                    Priority Objectives & KPIs
                  </span>
                  <p className="text-sm text-ink-secondary leading-relaxed bg-input p-4 rounded-2xl">
                    "{summary.activeLog.kpis}"
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Historic Months */}
          <div className="os-card-white p-4 sm:p-6 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-semibold text-ink">Historic Performance</h2>
                <span className="text-xs font-semibold bg-ink text-card px-2 py-0.5 rounded-full tabular-nums">
                  {filteredLogs.length}
                </span>
              </div>
              <Calendar size={16} className="text-ink-muted" />
            </div>

            {filteredLogs.length === 0 ? (
              <div className="py-12 text-center text-sm text-ink-muted">
                {selectedFilter === "all"
                  ? "No business snapshots recorded yet."
                  : `No snapshots recorded for ${activeFilterBiz?.name || "this business"} yet.`}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
                {filteredLogs.map((log) => {
                  const biz = getBusinessById(log.businessId, businesses);
                  const bizLabel = resolveBusinessName(
                    log.businessId,
                    log.businessName,
                    businesses
                  );
                  const logRev = getLogValue(log, "revenue");
                  const logProfit = getLogValue(log, "profit");
                  const logBurn = getLogValue(log, "burnRate");

                  return (
                    <div
                      key={log.id}
                      className="os-row-sage px-3.5 sm:px-4 py-3 sm:py-3.5 flex flex-col min-[440px]:flex-row min-[440px]:items-center justify-between gap-2.5 sm:gap-3 group"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <BusinessLogoBadge
                          business={biz}
                          fallbackName={bizLabel}
                          fallbackLogoUrl={log.businessLogoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-ink truncate">
                              {bizLabel}
                            </span>
                            <span className="text-xs font-medium text-ink-secondary tabular-nums">
                              {log.date}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                logProfit >= logBurn
                                  ? "bg-positive-bg text-positive"
                                  : "bg-card text-ink-secondary"
                              }`}
                            >
                              {logProfit >= logBurn ? "Net Positive" : "Breakeven"}
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary mt-0.5 break-words tabular-nums">
                            MRR {formatMoney(logRev, primaryCurrency)} · Profit{" "}
                            {formatMoney(logProfit, primaryCurrency)} · {log.customers} clients
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end min-[440px]:self-auto">
                        <button
                          type="button"
                          onClick={() => populateFields(log)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-ink bg-card hover:bg-sage px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
                          title="Load into form"
                        >
                          <RotateCcw size={12} />
                          <span>Load</span>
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
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Monthly Entry Form */}
        <div>
          <div className="os-card-white p-4 sm:p-6 lg:sticky lg:top-6 min-w-0">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[17px] font-semibold text-ink">Record Month</h2>
              <Sliders size={16} className="text-ink-muted" />
            </div>

            <form onSubmit={handleSaveLog} className="space-y-4 text-sm">
              {/* Business Selector + Live Logo Slot */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-ink-secondary">Business</label>
                  <button
                    type="button"
                    onClick={() => setManageModalOpen(true)}
                    className="text-[11px] font-semibold text-ink hover:underline cursor-pointer"
                  >
                    Manage / Logos
                  </button>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-sage-soft">
                  <BusinessLogoBadge business={selectedFormBiz} size="sm" />
                  <select
                    value={businessId}
                    onChange={(e) => setBusinessId(e.target.value)}
                    className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-ink outline-none cursor-pointer"
                  >
                    {businesses.map((biz) => (
                      <option key={biz.id} value={biz.id}>
                        {biz.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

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

              <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3">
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
                Save {selectedFormBiz?.name || "Business"} Snapshot
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Add / Edit Businesses & PostImage Logos Modal */}
      <ManageBusinessesModal
        isOpen={manageModalOpen}
        businesses={businesses}
        selectedFilter={selectedFilter}
        onClose={() => setManageModalOpen(false)}
        onShowAllCombined={() => setSelectedFilter("all")}
        onBusinessSaved={(biz, isNew) => {
          setBusinessId(biz.id);
          flashNotice(isNew ? `Added ${biz.name}` : `Updated ${biz.name}`);
        }}
        onBusinessDeleted={(deletedId, remaining) => {
          if (selectedFilter === deletedId) setSelectedFilter("all");
          if (businessId === deletedId) setBusinessId(remaining[0]?.id || "");
          flashNotice("Business removed");
        }}
      />
    </div>
  );
}
