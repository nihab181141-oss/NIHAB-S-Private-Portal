/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  subscribeCollection,
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import { AssetLiabilityEntry, FinancialTransaction, MobileBankingAppEntry } from "../types";
import { Plus, Trash2, Calendar, Wallet, Smartphone } from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, SUPPORTED_CURRENCIES } from "../utils/currency";

interface NetWorthProps {
  transactions?: FinancialTransaction[];
}

export default function NetWorth({ transactions = [] }: NetWorthProps) {
  const { rates, primaryCurrency, inputCurrency, setSystemCurrencies } = useCurrency();
  const [history, setHistory] = useState<AssetLiabilityEntry[]>([]);

  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [cash, setCash] = useState("");
  const [bankAccounts, setBankAccounts] = useState("");
  const [mobileBanking, setMobileBanking] = useState("");
  const [mobileBankingApps, setMobileBankingApps] = useState<
    { id: string; name: string; balance: string; currency: string }[]
  >([]);
  const [investments, setInvestments] = useState("");
  const [crypto, setCrypto] = useState("");
  const [realEstate, setRealEstate] = useState("");
  const [businessEquity, setBusinessEquity] = useState("");
  const [receivables, setReceivables] = useState("");
  const [liabilities, setLiabilities] = useState("");

  const [cashCurrency, setCashCurrency] = useState(inputCurrency);
  const [bankAccountsCurrency, setBankAccountsCurrency] = useState(inputCurrency);
  const [mobileBankingCurrency, setMobileBankingCurrency] = useState(inputCurrency);
  const [investmentsCurrency, setInvestmentsCurrency] = useState(inputCurrency);
  const [cryptoCurrency, setCryptoCurrency] = useState(inputCurrency);
  const [realEstateCurrency, setRealEstateCurrency] = useState(inputCurrency);
  const [businessEquityCurrency, setBusinessEquityCurrency] = useState(inputCurrency);
  const [receivablesCurrency, setReceivablesCurrency] = useState(inputCurrency);
  const [liabilitiesCurrency, setLiabilitiesCurrency] = useState(inputCurrency);

  useEffect(() => {
    setCashCurrency(inputCurrency);
    setBankAccountsCurrency(inputCurrency);
    setMobileBankingCurrency(inputCurrency);
    setInvestmentsCurrency(inputCurrency);
    setCryptoCurrency(inputCurrency);
    setRealEstateCurrency(inputCurrency);
    setBusinessEquityCurrency(inputCurrency);
    setReceivablesCurrency(inputCurrency);
    setLiabilitiesCurrency(inputCurrency);
  }, [inputCurrency]);

  useEffect(() => {
    const unsub = subscribeCollection("networth", setHistory);
    return () => unsub();
  }, []);

  const getTxDisplayAmount = (t: FinancialTransaction) => {
    if (t.originalAmount !== undefined && t.originalCurrency) {
      return convertAmount(t.originalAmount, t.originalCurrency, primaryCurrency, rates);
    }
    return t.amount || 0;
  };

  const getNwFieldDisplay = (
    entry: AssetLiabilityEntry | null,
    field: keyof NonNullable<AssetLiabilityEntry["originalAmounts"]>
  ) => {
    if (!entry) return 0;
    if (field === "mobileBanking" && entry.mobileBankingApps?.length) {
      return entry.mobileBankingApps.reduce(
        (sum, app) =>
          sum +
          convertAmount(
            app.balance || 0,
            app.currency || primaryCurrency,
            primaryCurrency,
            rates
          ),
        0
      );
    }
    const origAmt = entry.originalAmounts?.[field];
    const origCur = entry.originalCurrencies?.[field];
    if (origAmt !== undefined && origCur) {
      return convertAmount(origAmt, origCur, primaryCurrency, rates);
    }
    const raw = entry[field];
    return typeof raw === "number" ? raw : 0;
  };

  const getSnapshotTotals = (entry: AssetLiabilityEntry) => {
    const cashVal = getNwFieldDisplay(entry, "cash");
    const bankVal = getNwFieldDisplay(entry, "bankAccounts");
    const mobileVal = getNwFieldDisplay(entry, "mobileBanking");
    const invVal = getNwFieldDisplay(entry, "investments");
    const cryptoVal = getNwFieldDisplay(entry, "crypto");
    const realEstateVal = getNwFieldDisplay(entry, "realEstate");
    const bizEqVal = getNwFieldDisplay(entry, "businessEquity");
    const recvVal = getNwFieldDisplay(entry, "receivables");
    const liabVal = getNwFieldDisplay(entry, "liabilities");
    const assetsVal =
      cashVal +
      bankVal +
      mobileVal +
      invVal +
      cryptoVal +
      realEstateVal +
      bizEqVal +
      recvVal;
    return {
      cash: cashVal,
      bankAccounts: bankVal,
      mobileBanking: mobileVal,
      investments: invVal,
      crypto: cryptoVal,
      realEstate: realEstateVal,
      businessEquity: bizEqVal,
      receivables: recvVal,
      liabilities: liabVal,
      assets: assetsVal,
      netWorth: assetsVal - liabVal,
    };
  };

  const activeEntry: AssetLiabilityEntry | null = history[0] || null;
  const activeTotals = activeEntry ? getSnapshotTotals(activeEntry) : null;
  const lastSnapshotDate = activeEntry ? activeEntry.date : "0000-00-00";
  const subsequentTx = transactions.filter((t) => t.date > lastSnapshotDate);
  const txRunningAdjustment = subsequentTx.reduce((acc, t) => {
    const amt = getTxDisplayAmount(t);
    return t.type === "income" ? acc + amt : acc - amt;
  }, 0);

  const displayNetWorth = (activeTotals ? activeTotals.netWorth : 0) + txRunningAdjustment;
  const displayAssets = (activeTotals ? activeTotals.assets : 0) + txRunningAdjustment;
  const displayLiabilities = activeTotals ? activeTotals.liabilities : 0;

  const addMobileApp = (defaultName = "") => {
    setMobileBankingApps((prev) => {
      if (prev.length >= 20) return prev;
      // When converting from single Mobile Banking value for the first time, prefill balance once
      const initialBalance = prev.length === 0 && mobileBanking ? mobileBanking : "";
      return [
        ...prev,
        {
          id: `mfs_${Date.now()}_${prev.length}`,
          name: defaultName,
          balance: initialBalance,
          currency: mobileBankingCurrency || inputCurrency,
        },
      ];
    });
  };

  const updateMobileApp = (
    id: string,
    patch: Partial<{ name: string; balance: string; currency: string }>
  ) => {
    setMobileBankingApps((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removeMobileApp = (id: string) => {
    setMobileBankingApps((prev) => prev.filter((row) => row.id !== id));
  };

  const getConvertedMobileBankingTotal = () => {
    if (mobileBankingApps.length > 0) {
      return mobileBankingApps.reduce(
        (sum, row) =>
          sum + convertAmount(parseFloat(row.balance) || 0, row.currency, primaryCurrency, rates),
        0
      );
    }
    return convertAmount(parseFloat(mobileBanking) || 0, mobileBankingCurrency, primaryCurrency, rates);
  };

  const computeSums = () => {
    const mobileTotal = getConvertedMobileBankingTotal();
    const assets =
      convertAmount(parseFloat(cash) || 0, cashCurrency, primaryCurrency, rates) +
      convertAmount(parseFloat(bankAccounts) || 0, bankAccountsCurrency, primaryCurrency, rates) +
      mobileTotal +
      convertAmount(parseFloat(investments) || 0, investmentsCurrency, primaryCurrency, rates) +
      convertAmount(parseFloat(crypto) || 0, cryptoCurrency, primaryCurrency, rates) +
      convertAmount(parseFloat(realEstate) || 0, realEstateCurrency, primaryCurrency, rates) +
      convertAmount(parseFloat(businessEquity) || 0, businessEquityCurrency, primaryCurrency, rates) +
      convertAmount(parseFloat(receivables) || 0, receivablesCurrency, primaryCurrency, rates);
    const liab = convertAmount(
      parseFloat(liabilities) || 0,
      liabilitiesCurrency,
      primaryCurrency,
      rates
    );
    return { assets, liabilities: liab, net: assets - liab, mobileTotal };
  };

  const sums = computeSums();

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    const cleanApps: MobileBankingAppEntry[] = mobileBankingApps
      .map((row) => ({
        id: row.id.replace(/[^a-zA-Z0-9_-]/g, "") || `mfs_${Date.now()}`,
        name: row.name.trim(),
        balance: parseFloat(row.balance) || 0,
        currency: row.currency || primaryCurrency,
      }))
      .filter((row) => row.name.length > 0);

    const hasApps = cleanApps.length > 0;
    const convMobileTotal = hasApps
      ? cleanApps.reduce(
          (sum, row) => sum + convertAmount(row.balance, row.currency, primaryCurrency, rates),
          0
        )
      : convertAmount(parseFloat(mobileBanking) || 0, mobileBankingCurrency, primaryCurrency, rates);

    const orig = {
      cash: parseFloat(cash) || 0,
      bankAccounts: parseFloat(bankAccounts) || 0,
      mobileBanking: hasApps ? convMobileTotal : parseFloat(mobileBanking) || 0,
      investments: parseFloat(investments) || 0,
      crypto: parseFloat(crypto) || 0,
      realEstate: parseFloat(realEstate) || 0,
      businessEquity: parseFloat(businessEquity) || 0,
      receivables: parseFloat(receivables) || 0,
      liabilities: parseFloat(liabilities) || 0,
    };

    const conv = {
      cash: convertAmount(orig.cash, cashCurrency, primaryCurrency, rates),
      bankAccounts: convertAmount(orig.bankAccounts, bankAccountsCurrency, primaryCurrency, rates),
      mobileBanking: convMobileTotal,
      investments: convertAmount(orig.investments, investmentsCurrency, primaryCurrency, rates),
      crypto: convertAmount(orig.crypto, cryptoCurrency, primaryCurrency, rates),
      realEstate: convertAmount(orig.realEstate, realEstateCurrency, primaryCurrency, rates),
      businessEquity: convertAmount(orig.businessEquity, businessEquityCurrency, primaryCurrency, rates),
      receivables: convertAmount(orig.receivables, receivablesCurrency, primaryCurrency, rates),
      liabilities: convertAmount(orig.liabilities, liabilitiesCurrency, primaryCurrency, rates),
    };

    const totalAssets =
      conv.cash +
      conv.bankAccounts +
      conv.mobileBanking +
      conv.investments +
      conv.crypto +
      conv.realEstate +
      conv.businessEquity +
      conv.receivables;

    saveCollectionItem("networth", {
      id: date,
      date,
      ...conv,
      ...(hasApps ? { mobileBankingApps: cleanApps } : {}),
      netWorth: totalAssets - conv.liabilities,
      originalCurrencies: {
        cash: cashCurrency,
        bankAccounts: bankAccountsCurrency,
        mobileBanking: hasApps ? primaryCurrency : mobileBankingCurrency,
        investments: investmentsCurrency,
        crypto: cryptoCurrency,
        realEstate: realEstateCurrency,
        businessEquity: businessEquityCurrency,
        receivables: receivablesCurrency,
        liabilities: liabilitiesCurrency,
      },
      originalAmounts: orig,
      updatedAt: new Date().toISOString(),
    });

    setCash("");
    setBankAccounts("");
    setMobileBanking("");
    setMobileBankingApps([]);
    setInvestments("");
    setCrypto("");
    setRealEstate("");
    setBusinessEquity("");
    setReceivables("");
    setLiabilities("");
  };

  const handleDeleteEntry = (entryId: string) => {
    if (!window.confirm("Delete this net worth snapshot?")) return;
    deleteCollectionItem("networth", entryId);
  };

  const populateFields = (entry: AssetLiabilityEntry) => {
    setDate(entry.date);
    setCash((entry.originalAmounts?.cash ?? entry.cash).toString());
    setBankAccounts((entry.originalAmounts?.bankAccounts ?? entry.bankAccounts).toString());
    setMobileBanking((entry.originalAmounts?.mobileBanking ?? entry.mobileBanking).toString());
    setMobileBankingApps(
      Array.isArray(entry.mobileBankingApps)
        ? entry.mobileBankingApps.map((app) => ({
            id: app.id,
            name: app.name,
            balance: (app.balance ?? 0).toString(),
            currency: app.currency || primaryCurrency,
          }))
        : []
    );
    setInvestments((entry.originalAmounts?.investments ?? entry.investments).toString());
    setCrypto((entry.originalAmounts?.crypto ?? entry.crypto).toString());
    setRealEstate((entry.originalAmounts?.realEstate ?? entry.realEstate).toString());
    setBusinessEquity((entry.originalAmounts?.businessEquity ?? entry.businessEquity).toString());
    setReceivables((entry.originalAmounts?.receivables ?? entry.receivables).toString());
    setLiabilities((entry.originalAmounts?.liabilities ?? entry.liabilities).toString());

    setCashCurrency(entry.originalCurrencies?.cash ?? primaryCurrency);
    setBankAccountsCurrency(entry.originalCurrencies?.bankAccounts ?? primaryCurrency);
    setMobileBankingCurrency(entry.originalCurrencies?.mobileBanking ?? primaryCurrency);
    setInvestmentsCurrency(entry.originalCurrencies?.investments ?? primaryCurrency);
    setCryptoCurrency(entry.originalCurrencies?.crypto ?? primaryCurrency);
    setRealEstateCurrency(entry.originalCurrencies?.realEstate ?? primaryCurrency);
    setBusinessEquityCurrency(entry.originalCurrencies?.businessEquity ?? primaryCurrency);
    setReceivablesCurrency(entry.originalCurrencies?.receivables ?? primaryCurrency);
    setLiabilitiesCurrency(entry.originalCurrencies?.liabilities ?? primaryCurrency);
  };

  const allocation = (() => {
    if (!activeTotals) {
      return txRunningAdjustment > 0
        ? [{ name: "Cash", val: txRunningAdjustment, shade: "bg-ink", pct: 100 }]
        : [];
    }
    const total = activeTotals.assets + Math.max(0, txRunningAdjustment);
    if (total <= 0) return [];

    return [
      { name: "Cash", val: activeTotals.cash, shade: "bg-ink" },
      { name: "Bank Accounts", val: activeTotals.bankAccounts, shade: "bg-ink/85" },
      { name: "Mobile Banking", val: activeTotals.mobileBanking, shade: "bg-ink/70" },
      { name: "Investments", val: activeTotals.investments, shade: "bg-ink/55" },
      { name: "Crypto", val: activeTotals.crypto, shade: "bg-ink/40" },
      { name: "Real Estate", val: activeTotals.realEstate, shade: "bg-track" },
      { name: "Business Equity", val: activeTotals.businessEquity, shade: "bg-ink/30" },
      { name: "Receivables", val: activeTotals.receivables, shade: "bg-ink/20" },
    ]
      .filter((i) => i.val > 0)
      .map((i) => ({ ...i, pct: Math.round((i.val / total) * 100) }));
  })();

  const assetInputs = [
    { label: "Cash (Hand Cash)", val: cash, setVal: setCash, cur: cashCurrency, setCur: setCashCurrency },
    { label: "Bank Accounts", val: bankAccounts, setVal: setBankAccounts, cur: bankAccountsCurrency, setCur: setBankAccountsCurrency },
    { label: "Investments", val: investments, setVal: setInvestments, cur: investmentsCurrency, setCur: setInvestmentsCurrency },
    { label: "Crypto", val: crypto, setVal: setCrypto, cur: cryptoCurrency, setCur: setCryptoCurrency },
    { label: "Real Estate", val: realEstate, setVal: setRealEstate, cur: realEstateCurrency, setCur: setRealEstateCurrency },
    { label: "Business Equity", val: businessEquity, setVal: setBusinessEquity, cur: businessEquityCurrency, setCur: setBusinessEquityCurrency },
    { label: "Receivables", val: receivables, setVal: setReceivables, cur: receivablesCurrency, setCur: setReceivablesCurrency },
  ];

  return (
    <div id="networth-ledger-panel" className="space-y-6 text-ink pb-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            Net Worth
          </h1>
          <p className="text-[14px] text-ink-secondary mt-1">
            Track assets, liabilities, and historical snapshots in {primaryCurrency}.
          </p>
        </div>
        <div
          className="inline-flex items-center gap-0.5 p-0.5 rounded-[12px] bg-sage-soft self-start sm:self-auto shrink-0"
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
      </div>

      {/* Hero White Net Worth Card */}
      <section className="os-card-white p-5 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6 overflow-hidden">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[13px] font-medium text-ink-secondary">
            <Wallet size={15} />
            <span>Total Net Worth</span>
          </div>
          <div className="os-kpi text-[clamp(2rem,7.2vw,3.25rem)] text-ink mt-3 break-words">
            {formatMoney(displayNetWorth, primaryCurrency)}
          </div>
          <p className="text-[12px] text-ink-muted mt-2 tabular-nums">
            {activeEntry
              ? `Updated ${new Date(activeEntry.updatedAt).toLocaleDateString()}`
              : "No snapshots saved yet"}
          </p>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-4 sm:gap-10 pt-4 md:pt-0 border-t md:border-t-0 border-divider">
          <div className="min-w-0">
            <span className="text-[12px] text-ink-secondary block">Assets</span>
            <span className="os-kpi text-[clamp(1.2rem,4vw,1.5rem)] text-ink mt-1 block break-words">
              {formatMoney(displayAssets, primaryCurrency)}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-[12px] font-medium text-ink-secondary block">Liabilities</span>
            <span className="os-kpi text-[clamp(1.2rem,4vw,1.5rem)] text-negative mt-1 block break-words">
              {formatMoney(displayLiabilities, primaryCurrency)}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Allocation + History */}
        <div className="lg:col-span-7 space-y-5">
          {allocation.length > 0 && (
            <section className="os-card-sage p-6 space-y-5">
              <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
                Asset Allocation
              </h2>
              <div className="w-full h-4 rounded-full bg-card/70 overflow-hidden flex gap-0.5 p-0.5">
                {allocation.map((item, idx) => (
                  <div
                    key={idx}
                    style={{ width: `${item.pct}%` }}
                    className={`${item.shade} h-full rounded-full`}
                    title={`${item.name}: ${item.pct}%`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {allocation.map((item, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
                      <span className={`w-2.5 h-2.5 rounded-full ${item.shade}`} />
                      <span>{item.name}</span>
                    </div>
                    <div className="text-[12px] text-ink-secondary tabular-nums pl-4.5">
                      {formatMoney(item.val, primaryCurrency)} · {item.pct}%
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
                Snapshots · {history.length}
              </h2>
              <Calendar size={16} className="text-ink-secondary" />
            </div>

            {history.length === 0 ? (
              <div className="os-card-sage-soft p-10 text-center space-y-2">
                <p className="text-[15px] font-medium text-ink">No snapshots yet</p>
                <p className="text-[13px] text-ink-secondary">
                  Add your current balances to begin tracking wealth over time.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {history.map((entry) => {
                  const snap = getSnapshotTotals(entry);
                  return (
                    <div
                      key={entry.id}
                      className="os-row-sage px-4 py-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-semibold text-ink tabular-nums">
                          {formatMoney(snap.netWorth, primaryCurrency)}
                        </div>
                        <div className="text-[12px] text-ink-secondary tabular-nums mt-0.5">
                          {entry.date} · Debt {formatMoney(snap.liabilities, primaryCurrency)}
                        </div>
                        <div className="text-[11px] text-ink-muted tabular-nums mt-0.5 truncate">
                          Cash {formatMoney(snap.cash, primaryCurrency)} · Bank{" "}
                          {formatMoney(snap.bankAccounts, primaryCurrency)} · MFS{" "}
                          {formatMoney(snap.mobileBanking, primaryCurrency)}
                          {entry.mobileBankingApps && entry.mobileBankingApps.length > 0
                            ? ` (${entry.mobileBankingApps.map((a) => a.name).join(", ")})`
                            : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => populateFields(entry)}
                          className="px-3 py-1.5 rounded-[12px] bg-card text-[12px] font-medium text-ink hover:bg-sage cursor-pointer transition-colors"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => handleDeleteEntry(entry.id)}
                          aria-label="Delete snapshot"
                          className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-bg transition-colors cursor-pointer"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Snapshot Form */}
        <section className="lg:col-span-5 os-card-white p-5 sm:p-6">
          <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink mb-5">
            Save Snapshot
          </h2>

          <form onSubmit={handleSaveEntry} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-secondary block">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="os-input w-full px-3.5 py-3 text-[14px] tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              {assetInputs.map((field) => (
                <div key={field.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <label className="text-[12px] font-medium text-ink-secondary truncate">
                      {field.label}
                    </label>
                    <select
                      value={field.cur}
                      onChange={(e) => field.setCur(e.target.value)}
                      className="text-[11px] font-medium text-ink-muted bg-transparent outline-none cursor-pointer"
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
                    step="any"
                    value={field.val}
                    onChange={(e) => field.setVal(e.target.value)}
                    placeholder="0"
                    className="os-input w-full px-3 py-2.5 text-[14px] font-medium tabular-nums"
                  />
                </div>
              ))}
            </div>

            {/* Customizable Mobile Banking Apps Section */}
            <div className="space-y-2.5 pt-2 border-t border-divider">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
                  <Smartphone size={14} className="text-ink-secondary" />
                  <span>Mobile Banking</span>
                  {mobileBankingApps.length > 0 && (
                    <span className="text-[11px] font-semibold text-ink-secondary tabular-nums">
                      ({formatMoney(sums.mobileTotal, primaryCurrency)})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => addMobileApp("")}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sage-soft hover:bg-sage text-[11px] font-semibold text-ink cursor-pointer transition-colors"
                >
                  <Plus size={12} />
                  <span>{mobileBankingApps.length > 0 ? "Add App" : "Customize Apps"}</span>
                </button>
              </div>

              {mobileBankingApps.length === 0 ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-ink-muted">
                      Total balance (or tap Customize Apps to rename/split)
                    </span>
                    <select
                      value={mobileBankingCurrency}
                      onChange={(e) => setMobileBankingCurrency(e.target.value)}
                      className="text-[11px] font-medium text-ink-muted bg-transparent outline-none cursor-pointer"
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
                    step="any"
                    value={mobileBanking}
                    onChange={(e) => setMobileBanking(e.target.value)}
                    placeholder="0"
                    className="os-input w-full px-3 py-2.5 text-[14px] font-medium tabular-nums"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  {mobileBankingApps.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-12 gap-2 items-center bg-sage-soft/60 p-2 rounded-xl"
                    >
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateMobileApp(row.id, { name: e.target.value })}
                        placeholder="App name (e.g. bKash)"
                        maxLength={60}
                        className="col-span-5 os-input px-2.5 py-2 text-[12.5px] font-medium"
                      />
                      <input
                        type="number"
                        step="any"
                        value={row.balance}
                        onChange={(e) => updateMobileApp(row.id, { balance: e.target.value })}
                        placeholder="0"
                        className="col-span-4 os-input px-2.5 py-2 text-[12.5px] font-medium tabular-nums"
                      />
                      <select
                        value={row.currency}
                        onChange={(e) => updateMobileApp(row.id, { currency: e.target.value })}
                        className="col-span-2 text-[11px] font-semibold text-ink bg-transparent outline-none cursor-pointer"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeMobileApp(row.id)}
                        aria-label="Remove app"
                        className="col-span-1 flex items-center justify-center text-ink-muted hover:text-negative cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <p className="text-[11px] text-ink-muted">
                    Names and balances save with this snapshot and show separately on Overview.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-divider">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-negative">Liabilities / Debt</label>
                <select
                  value={liabilitiesCurrency}
                  onChange={(e) => setLiabilitiesCurrency(e.target.value)}
                  className="text-[11px] font-medium text-ink-muted bg-transparent outline-none cursor-pointer"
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
                step="any"
                value={liabilities}
                onChange={(e) => setLiabilities(e.target.value)}
                placeholder="0"
                className="os-input w-full px-3.5 py-3 text-[14px] font-medium tabular-nums"
              />
            </div>

            {/* Live Calculation */}
            <div className="os-card-sage-soft p-4 space-y-1.5 text-[13px] tabular-nums">
              <div className="flex justify-between text-ink-secondary">
                <span>Assets</span>
                <span className="font-medium text-ink">{formatMoney(sums.assets, primaryCurrency)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Liabilities</span>
                <span className="font-medium text-negative">
                  -{formatMoney(sums.liabilities, primaryCurrency)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-divider font-semibold text-ink">
                <span>Net Worth</span>
                <span>{formatMoney(sums.net, primaryCurrency)}</span>
              </div>
            </div>

            <button
              type="submit"
              className="os-btn-primary w-full py-3.5 px-5 text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus size={17} />
              <span>Save Snapshot</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
