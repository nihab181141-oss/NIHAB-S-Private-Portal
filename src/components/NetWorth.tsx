/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { AssetLiabilityEntry, FinancialTransaction } from "../types";
import { 
  DollarSign, 
  Wallet, 
  TrendingUp, 
  PlusCircle, 
  Trash2, 
  RefreshCw, 
  TrendingDown, 
  Percent,
  Calendar,
  Building,
  Coins,
  Briefcase,
  AlertOctagon
} from "lucide-react";
import { motion } from "motion/react";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, SUPPORTED_CURRENCIES } from "../utils/currency";

interface NetWorthProps {
  userId: string;
  transactions?: FinancialTransaction[];
}

export default function NetWorth({ userId, transactions = [] }: NetWorthProps) {
  const { rates, primaryCurrency, inputCurrency } = useCurrency();
  const [history, setHistory] = useState<AssetLiabilityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Form parameters
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [cash, setCash] = useState("");
  const [bankAccounts, setBankAccounts] = useState("");
  const [mobileBanking, setMobileBanking] = useState("");
  const [investments, setInvestments] = useState("");
  const [crypto, setCrypto] = useState("");
  const [realEstate, setRealEstate] = useState("");
  const [businessEquity, setBusinessEquity] = useState("");
  const [receivables, setReceivables] = useState("");
  const [liabilities, setLiabilities] = useState("");

  // Category Currency States
  const [cashCurrency, setCashCurrency] = useState(inputCurrency);
  const [bankAccountsCurrency, setBankAccountsCurrency] = useState(inputCurrency);
  const [mobileBankingCurrency, setMobileBankingCurrency] = useState(inputCurrency);
  const [investmentsCurrency, setInvestmentsCurrency] = useState(inputCurrency);
  const [cryptoCurrency, setCryptoCurrency] = useState(inputCurrency);
  const [realEstateCurrency, setRealEstateCurrency] = useState(inputCurrency);
  const [businessEquityCurrency, setBusinessEquityCurrency] = useState(inputCurrency);
  const [receivablesCurrency, setReceivablesCurrency] = useState(inputCurrency);
  const [liabilitiesCurrency, setLiabilitiesCurrency] = useState(inputCurrency);

  // Sync baseline default currency on profile load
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

  const collPath = `users/${userId}/networth`;

  // Real-time synchronization
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, "users", userId, "networth"), orderBy("date", "desc"), limit(60));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: AssetLiabilityEntry[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as AssetLiabilityEntry);
      });
      setHistory(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, collPath);
    });

    return () => unsubscribe();
  }, [userId]);

  const activeEntry: AssetLiabilityEntry | null = history[0] || null;

  // Real-time transaction adjustments for subsequent transactions logged after the last baseline snapshot
  const lastSnapshotDate = activeEntry ? activeEntry.date : "0000-00-00";
  const subsequentTx = transactions.filter(t => t.date > lastSnapshotDate);
  const txRunningAdjustment = subsequentTx.reduce((acc, t) => {
    return t.type === "income" ? acc + t.amount : acc - t.amount;
  }, 0);

  const displayNetWorth = (activeEntry ? activeEntry.netWorth : 0) + txRunningAdjustment;
  const displayAssets = (activeEntry ? (activeEntry.netWorth + activeEntry.liabilities) : 0) + txRunningAdjustment;
  const displayLiabilities = activeEntry ? activeEntry.liabilities : 0;

  // Real-time dynamic summation helper with automated translation converting to primary standard
  const computeActiveSums = () => {
    const rawCash = convertAmount(parseFloat(cash) || 0, cashCurrency, primaryCurrency, rates);
    const rawBanks = convertAmount(parseFloat(bankAccounts) || 0, bankAccountsCurrency, primaryCurrency, rates);
    const rawMfs = convertAmount(parseFloat(mobileBanking) || 0, mobileBankingCurrency, primaryCurrency, rates);
    const rawInvest = convertAmount(parseFloat(investments) || 0, investmentsCurrency, primaryCurrency, rates);
    const rawCrypto = convertAmount(parseFloat(crypto) || 0, cryptoCurrency, primaryCurrency, rates);
    const rawRealEstate = convertAmount(parseFloat(realEstate) || 0, realEstateCurrency, primaryCurrency, rates);
    const rawEquity = convertAmount(parseFloat(businessEquity) || 0, businessEquityCurrency, primaryCurrency, rates);
    const rawReceive = convertAmount(parseFloat(receivables) || 0, receivablesCurrency, primaryCurrency, rates);
    const rawLiab = convertAmount(parseFloat(liabilities) || 0, liabilitiesCurrency, primaryCurrency, rates);

    const assets = rawCash + rawBanks + rawMfs + rawInvest + rawCrypto + rawRealEstate + rawEquity + rawReceive;
    const net = assets - rawLiab;
    return { assets, liabilities: rawLiab, net };
  };

  const sums = computeActiveSums();

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;

    // Use date (YYYY-MM-DD) as document ID to enforce a single snapshot log per day
    const id = date;
    const docRef = doc(db, "users", userId, "networth", id);

    const rawCashOriginal = parseFloat(cash) || 0;
    const rawBanksOriginal = parseFloat(bankAccounts) || 0;
    const rawMfsOriginal = parseFloat(mobileBanking) || 0;
    const rawInvestOriginal = parseFloat(investments) || 0;
    const rawCryptoOriginal = parseFloat(crypto) || 0;
    const rawRealEstateOriginal = parseFloat(realEstate) || 0;
    const rawEquityOriginal = parseFloat(businessEquity) || 0;
    const rawReceiveOriginal = parseFloat(receivables) || 0;
    const rawLiabOriginal = parseFloat(liabilities) || 0;

    const rawCashConverted = convertAmount(rawCashOriginal, cashCurrency, primaryCurrency, rates);
    const rawBanksConverted = convertAmount(rawBanksOriginal, bankAccountsCurrency, primaryCurrency, rates);
    const rawMfsConverted = convertAmount(rawMfsOriginal, mobileBankingCurrency, primaryCurrency, rates);
    const rawInvestConverted = convertAmount(rawInvestOriginal, investmentsCurrency, primaryCurrency, rates);
    const rawCryptoConverted = convertAmount(rawCryptoOriginal, cryptoCurrency, primaryCurrency, rates);
    const rawRealEstateConverted = convertAmount(rawRealEstateOriginal, realEstateCurrency, primaryCurrency, rates);
    const rawEquityConverted = convertAmount(rawEquityOriginal, businessEquityCurrency, primaryCurrency, rates);
    const rawReceiveConverted = convertAmount(rawReceiveOriginal, receivablesCurrency, primaryCurrency, rates);
    const rawLiabConverted = convertAmount(rawLiabOriginal, liabilitiesCurrency, primaryCurrency, rates);

    const assets = rawCashConverted + rawBanksConverted + rawMfsConverted + rawInvestConverted + rawCryptoConverted + rawRealEstateConverted + rawEquityConverted + rawReceiveConverted;
    const netValue = assets - rawLiabConverted;

    const newEntry: AssetLiabilityEntry = {
      id,
      date,
      cash: rawCashConverted,
      bankAccounts: rawBanksConverted,
      mobileBanking: rawMfsConverted,
      investments: rawInvestConverted,
      crypto: rawCryptoConverted,
      realEstate: rawRealEstateConverted,
      businessEquity: rawEquityConverted,
      receivables: rawReceiveConverted,
      liabilities: rawLiabConverted,
      netWorth: netValue,
      originalCurrencies: {
        cash: cashCurrency,
        bankAccounts: bankAccountsCurrency,
        mobileBanking: mobileBankingCurrency,
        investments: investmentsCurrency,
        crypto: cryptoCurrency,
        realEstate: realEstateCurrency,
        businessEquity: businessEquityCurrency,
        receivables: receivablesCurrency,
        liabilities: liabilitiesCurrency
      },
      originalAmounts: {
        cash: rawCashOriginal,
        bankAccounts: rawBanksOriginal,
        mobileBanking: rawMfsOriginal,
        investments: rawInvestOriginal,
        crypto: rawCryptoOriginal,
        realEstate: rawRealEstateOriginal,
        businessEquity: rawEquityOriginal,
        receivables: rawReceiveOriginal,
        liabilities: rawLiabOriginal
      },
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(docRef, newEntry);
      
      // Auto-clear inputs in preparation for next updates
      setCash("");
      setBankAccounts("");
      setMobileBanking("");
      setInvestments("");
      setCrypto("");
      setRealEstate("");
      setBusinessEquity("");
      setReceivables("");
      setLiabilities("");
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}/networth/${id}`);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!window.confirm("Verify: Permanently delete this historic Net Worth baseline snapshot?")) return;
    try {
      await deleteDoc(doc(db, "users", userId, "networth", entryId));
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/networth/${entryId}`);
    }
  };

  // Populate active balance numbers to the forms helper
  const populateFields = (entry: AssetLiabilityEntry) => {
    setDate(entry.date);
    setCash((entry.originalAmounts?.cash ?? entry.cash).toString());
    setBankAccounts((entry.originalAmounts?.bankAccounts ?? entry.bankAccounts).toString());
    setMobileBanking((entry.originalAmounts?.mobileBanking ?? entry.mobileBanking).toString());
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

  // Asset allocations breakdown for graphics
  const getAllocationData = () => {
    if (!activeEntry) {
      if (txRunningAdjustment > 0) {
        return [
          { name: "Liquid Cash", val: txRunningAdjustment, color: "bg-emerald-400" }
        ].map(item => ({
          ...item,
          percentage: 100
        }));
      }
      return [];
    }
    const totalAssets = (
      activeEntry.cash +
      activeEntry.bankAccounts +
      activeEntry.mobileBanking +
      activeEntry.investments +
      activeEntry.crypto +
      activeEntry.realEstate +
      activeEntry.businessEquity +
      activeEntry.receivables
    ) + txRunningAdjustment;

    if (totalAssets <= 0) return [];

    const liquidCashVal = Math.max(0, activeEntry.cash + activeEntry.bankAccounts + activeEntry.mobileBanking + txRunningAdjustment);

    return [
      { name: "Liquid Cash", val: liquidCashVal, color: "bg-emerald-400" },
      { name: "Stocks / Bonds", val: activeEntry.investments, color: "bg-cyan-400" },
      { name: "Crypto", val: activeEntry.crypto, color: "bg-amber-400" },
      { name: "Real Estate", val: activeEntry.realEstate, color: "bg-orange-400" },
      { name: "Business Equity", val: activeEntry.businessEquity, color: "bg-pink-400" },
      { name: "Receivables", val: activeEntry.receivables, color: "bg-indigo-400" }
    ].filter(item => item.val > 0).map(item => ({
      ...item,
      percentage: Math.round((item.val / totalAssets) * 100)
    }));
  };

  const allocation = getAllocationData();

  return (
    <div id="networth-ledger-panel" className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-neutral-800 font-sans text-left">
      {/* Top net worth banner widget */}
      <div className="lg:col-span-3 bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
        <div>
          <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block font-sans">Compounded Private Net Worth</span>
          <span className="text-4xl font-extrabold text-neutral-950 mt-2 block tracking-tight">
            {formatMoney(displayNetWorth, primaryCurrency)}
          </span>
          <p className="text-[10px] text-neutral-400 font-mono mt-1.5 uppercase tracking-wider font-bold">
            Reporting Base: {primaryCurrency} | Updated: {activeEntry ? new Date(activeEntry.updatedAt).toLocaleString() : "No baseline snapshots recorded."}
          </p>
        </div>
 
        {/* Assets & Liabilities balances split */}
        <div className="flex flex-wrap gap-8">
          <div className="border-l-2 border-emerald-500 pl-4 py-1">
            <span className="text-[10px] font-mono text-neutral-400 block uppercase tracking-wider">Aggregate Asset Base</span>
            <span className="text-xl font-bold text-neutral-900 mt-1 block">
              {formatMoney(displayAssets, primaryCurrency)}
            </span>
          </div>
 
          <div className="border-l-2 border-[#d23f3f] pl-4 py-1">
            <span className="text-[10px] font-mono text-neutral-400 block uppercase tracking-wider">Liability / Debt Ceiling</span>
            <span className="text-xl font-bold text-neutral-900 mt-1 block">
              {formatMoney(displayLiabilities, primaryCurrency)}
            </span>
          </div>
        </div>
      </div>
 
      {/* Main Historical History Matrix & Graphics */}
      <div className="lg:col-span-2 space-y-6">
        {/* Dynamic Asset Allocation Visualizer */}
        {activeEntry && allocation.length > 0 && (
          <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
            <div className="flex items-center gap-2 mb-4 border-b border-neutral-100 pb-3">
              <Percent className="text-neutral-500" size={16} />
              <h2 className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-400">Asset Allocation Breakdown</h2>
            </div>
 
            {/* Allocation bars stacked */}
            <div className="w-full flex h-4 rounded-full overflow-hidden bg-neutral-100 mb-6">
              {allocation.map((item, index) => (
                <div 
                  key={index} 
                  style={{ width: `${item.percentage}%` }} 
                  className={`${item.color} h-full`}
                  title={`${item.name}: ${item.percentage}%`}
                />
              ))}
            </div>
 
            {/* Legend checklist */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {allocation.map((item, index) => (
                <div key={index} className="flex items-center gap-2.5">
                  <div className={`w-3 h-3 rounded-md ${item.color} shrink-0`} />
                  <div>
                    <span className="text-xs font-semibold text-neutral-800 block leading-none">{item.name}</span>
                    <span className="text-[10px] font-mono text-neutral-400 leading-none mt-1 block">{formatMoney(item.val, primaryCurrency)} ({item.percentage}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
 
        {/* Log History */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-4">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400">Historical Snapshot Ledger</span>
            <Calendar size={15} className="text-neutral-400" />
          </div>
 
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="animate-spin text-neutral-400" size={20} />
              <span className="text-xs text-neutral-400 font-mono">LOADING SNAPSHOTS...</span>
            </div>
          ) : history.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400 font-mono">
              NO HISTORY SNAPSHOTS RECORDED YET. FILL IN PARAMETERS TO DEPLOY.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[360px] overflow-y-auto pr-2 custom-scrollbar">
              {history.map((entry) => (
                <div key={entry.id} className="py-4 flex items-center justify-between hover:bg-neutral-50 px-2 rounded-2xl transition-colors group">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-xs font-mono text-neutral-500">
                      {entry.date.slice(5)}
                    </div>
                    <div>
                      <span className="text-xs font-mono text-neutral-400 block">{entry.date}</span>
                      <span className="text-sm font-semibold text-neutral-900 tracking-tight">Net Capital: {formatMoney(entry.netWorth, primaryCurrency)}</span>
                    </div>
                  </div>
 
                  <div className="flex items-center gap-3.5">
                    <button
                      onClick={() => populateFields(entry)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-sans border border-neutral-200 bg-white px-2.5 py-1 rounded-xl hover:border-neutral-400 text-neutral-600 font-medium cursor-pointer shadow-sm"
                    >
                      EDIT BALANCES
                    </button>
                    <button
                      onClick={() => handleDeleteEntry(entry.id)}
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
 
      {/* Snapshot Ledger Insertion Form */}
      <div>
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 sticky top-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-4">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400 font-semibold">Snapshot Asset Form</span>
            <PlusCircle size={15} className="text-neutral-400" />
          </div>
 
          <form onSubmit={handleSaveEntry} className="space-y-3.5 text-xs font-sans text-left">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 tracking-wider">Snapshot Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 focus:border-neutral-400 outline-none font-sans"
              />
            </div>
 
            {/* Assets Grid */}
            <div className="flex items-center justify-between border-b border-neutral-100 pb-1 mt-4">
              <h3 className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-widest">Assets Baseline</h3>
              <span className="text-[9px] font-mono text-neutral-400 font-semibold uppercase">Choose Currency Inside Label</span>
            </div>
            
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Liquid Cash</label>
                  <select
                    value={cashCurrency}
                    onChange={(e) => setCashCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={cash}
                    onChange={(e) => setCash(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(cash) > 0 && cashCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(cash), cashCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Bank Accounts</label>
                  <select
                    value={bankAccountsCurrency}
                    onChange={(e) => setBankAccountsCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={bankAccounts}
                    onChange={(e) => setBankAccounts(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(bankAccounts) > 0 && bankAccountsCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(bankAccounts), bankAccountsCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">MFS / Mobile</label>
                  <select
                    value={mobileBankingCurrency}
                    onChange={(e) => setMobileBankingCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={mobileBanking}
                    onChange={(e) => setMobileBanking(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(mobileBanking) > 0 && mobileBankingCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(mobileBanking), mobileBankingCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Stocks / Bonds</label>
                  <select
                    value={investmentsCurrency}
                    onChange={(e) => setInvestmentsCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={investments}
                    onChange={(e) => setInvestments(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(investments) > 0 && investmentsCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(investments), investmentsCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Crypto Holdings</label>
                  <select
                    value={cryptoCurrency}
                    onChange={(e) => setCryptoCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={crypto}
                    onChange={(e) => setCrypto(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(crypto) > 0 && cryptoCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(crypto), cryptoCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Real Estate</label>
                  <select
                    value={realEstateCurrency}
                    onChange={(e) => setRealEstateCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={realEstate}
                    onChange={(e) => setRealEstate(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(realEstate) > 0 && realEstateCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(realEstate), realEstateCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Business Equity</label>
                  <select
                    value={businessEquityCurrency}
                    onChange={(e) => setBusinessEquityCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={businessEquity}
                    onChange={(e) => setBusinessEquity(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(businessEquity) > 0 && businessEquityCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(businessEquity), businessEquityCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
 
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide font-medium">Receivables</label>
                  <select
                    value={receivablesCurrency}
                    onChange={(e) => setReceivablesCurrency(e.target.value)}
                    className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                  >
                    {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={receivables}
                    onChange={(e) => setReceivables(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 rounded-xl py-1.5 px-2.5 text-neutral-800 focus:border-neutral-450 text-xs font-semibold outline-none"
                  />
                </div>
                {parseFloat(receivables) > 0 && receivablesCurrency !== primaryCurrency && (
                  <span className="text-[8.5px] font-mono text-emerald-600 block mt-0.5 text-right">
                    ≈ {formatMoney(convertAmount(parseFloat(receivables), receivablesCurrency, primaryCurrency, rates), primaryCurrency)}
                  </span>
                )}
              </div>
            </div>
 
            {/* Liabilities Grid */}
            <h3 className="text-[10px] font-extrabold text-[#d23f3f] uppercase tracking-widest border-b border-neutral-100 pb-1 mt-4">Liabilities / Debts</h3>
            
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[9px] font-mono uppercase text-neutral-400 tracking-wide">Total Loan/Payable Balance</label>
                <select
                  value={liabilitiesCurrency}
                  onChange={(e) => setLiabilitiesCurrency(e.target.value)}
                  className="text-[9px] font-mono text-neutral-400 bg-transparent border-none outline-none cursor-pointer font-bold hover:text-neutral-700"
                >
                  {SUPPORTED_CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                </select>
              </div>
              <input
                type="number"
                value={liabilities}
                onChange={(e) => setLiabilities(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-3 text-neutral-800 focus:border-[#d23f3f] text-xs font-semibold outline-none"
              />
              {parseFloat(liabilities) > 0 && liabilitiesCurrency !== primaryCurrency && (
                <span className="text-[8.5px] font-mono text-[#d23f3f] block mt-0.5 text-right">
                  ≈ {formatMoney(convertAmount(parseFloat(liabilities), liabilitiesCurrency, primaryCurrency, rates), primaryCurrency)}
                </span>
              )}
            </div>
 
            {/* Live calculated values inside form */}
            <div className="bg-neutral-50 rounded-2xl p-3.5 border border-neutral-150 text-[11px] font-mono space-y-1 mt-4 shadow-sm">
              <div className="flex justify-between">
                <span className="text-[#8e8e8e]">Form Sum Assets:</span>
                <span className="text-neutral-800 font-semibold">{formatMoney(sums.assets, primaryCurrency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8e8e8e]">Form Sum Debt:</span>
                <span className="text-[#d23f3f] font-semibold">{formatMoney(sums.liabilities, primaryCurrency)}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-100 pt-1.5 text-xs font-bold">
                <span className="text-neutral-800">Calculated Net Worth:</span>
                <span className="text-neutral-900">{formatMoney(sums.net, primaryCurrency)}</span>
              </div>
            </div>
 
            <button
              type="submit"
              className="w-full bg-[#828282] hover:bg-[#6c6c6c] text-white font-bold py-3 px-4 rounded-xl text-center uppercase tracking-wider block shadow-sm cursor-pointer transition-colors mt-6"
            >
              Deploy Snapshot
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
