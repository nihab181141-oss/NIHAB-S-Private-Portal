/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { FinancialTransaction } from "../types";
import { 
  PlusCircle, 
  Trash2, 
  DollarSign, 
  Calendar, 
  Tag as TagIcon, 
  FileText, 
  TrendingUp, 
  TrendingDown, 
  ListFilter,
  Check,
  RefreshCw,
  Globe,
  AlertTriangle
} from "lucide-react";
import { motion } from "motion/react";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, validateCurrencyAmount, SUPPORTED_CURRENCIES } from "../utils/currency";

interface TransactionsProps {
  userId: string;
}

const CATEGORIES = [
  "Food",
  "Travel",
  "Business Core",
  "Education",
  "Gym & Fitness",
  "Studies & Books",
  "Life & Subscriptions",
  "Investment Outlay",
  "Crypto Outlay",
  "Salary",
  "Freelancing Earnings",
  "Dividend/Yield",
  "Business Profit Draw",
  "Miscellany"
];

export default function Transactions({ userId }: TransactionsProps) {
  const { rates, primaryCurrency, inputCurrency } = useCurrency();
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  // Form State
  const [amount, setAmount] = useState("");
  const [txCurrency, setTxCurrency] = useState(inputCurrency);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [notes, setNotes] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [warningMsg, setWarningMsg] = useState("");

  useEffect(() => {
    setTxCurrency(inputCurrency);
  }, [inputCurrency]);

  useEffect(() => {
    const parsed = parseFloat(amount);
    if (!isNaN(parsed) && parsed > 0) {
      const res = validateCurrencyAmount(parsed, txCurrency);
      setWarningMsg(res.warning || "");
    } else {
      setWarningMsg("");
    }
  }, [amount, txCurrency]);

  const collPath = `users/${userId}/transactions`;

  // Real-time synchronization
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, "users", userId, "transactions"), orderBy("date", "desc"), orderBy("createdAt", "desc"), limit(200));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items: FinancialTransaction[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as FinancialTransaction);
      });
      setTransactions(items);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, collPath);
    });

    return () => unsubscribe();
  }, [userId]);

  // Compute stats
  const totalIncome = transactions
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const netSavingsRate = totalIncome > 0 
    ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpense) / totalIncome) * 100))) 
    : 0;

  // Form Filter State
  const [categoryFilter, setCategoryFilter] = useState("All");

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = parseFloat(amount);
    if (!amount || isNaN(rawAmount) || rawAmount <= 0) return;

    const id = "tx_" + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    const tags = tagsInput
      .split(",")
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);

    const docRef = doc(db, "users", userId, "transactions", id);

    // Convert rawAmount from originalCurrency to primary/reporting currency standard
    const convertedAmount = convertAmount(rawAmount, txCurrency, primaryCurrency, rates);

    const newTx: FinancialTransaction = {
      id,
      amount: convertedAmount,
      originalAmount: rawAmount,
      originalCurrency: txCurrency,
      type,
      category,
      notes: notes.trim(),
      tags,
      date,
      createdAt: new Date().toISOString()
    };

    try {
      await setDoc(docRef, newTx);
      // Reset form options
      setAmount("");
      setNotes("");
      setTagsInput("");
      setDate(new Date().toISOString().split("T")[0]);
      setShowAddForm(false);
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}/transactions/${id}`);
    }
  };

  const handleDeleteTransaction = async (txId: string) => {
    if (!window.confirm("Verify: Confirm immediate removal of ledger record?")) return;
    try {
      await deleteDoc(doc(db, "users", userId, "transactions", txId));
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.DELETE, `users/${userId}/transactions/${txId}`);
    }
  };

  const filteredTransactions = transactions.filter(t => {
    if (categoryFilter !== "All" && t.category !== categoryFilter) return false;
    return true;
  });

  return (
    <div id="ledger-tracker" className="grid grid-cols-1 xl:grid-cols-3 gap-8 text-neutral-800 dark:text-neutral-200 font-sans text-left animate-fade-in max-w-5xl mx-auto pb-12">
      {/* Dynamic Summary Cards */}
      <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Monthly Income Card */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_4px_12px_rgb(0,0,0,0.01)] hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest block font-sans">Total Inflow Balance</span>
            <span className="text-3xl font-bold tracking-tight text-emerald-600 mt-2 block font-sans">{formatMoney(totalIncome, primaryCurrency)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-450 dark:text-neutral-500">
            <TrendingUp size={14} className="text-emerald-500" />
            <span>Active capital ledger inflows</span>
          </div>
        </div>

        {/* Monthly Expense Card */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_4px_12px_rgb(0,0,0,0.01)] hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest block font-sans">Total Outflow Expense</span>
            <span className="text-3xl font-bold tracking-tight text-red-500 mt-2 block font-sans">{formatMoney(totalExpense, primaryCurrency)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-450 dark:text-neutral-500">
            <TrendingDown size={14} className="text-red-500" />
            <span>Operational currency outflows</span>
          </div>
        </div>

        {/* Ledger Savings Rate Card */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_4px_12px_rgb(0,0,0,0.01)] hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group">
          <div>
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest block font-sans">Savings Quotient</span>
            <span className="text-3xl font-bold tracking-tight text-neutral-900 dark:text-white mt-2 block font-sans">{netSavingsRate}%</span>
          </div>
          <div className="w-full bg-neutral-100 dark:bg-neutral-800 rounded-full h-1.5 mt-2 overflow-hidden">
            <div className="bg-neutral-900 dark:bg-neutral-400 h-full rounded-full transition-all duration-300" style={{ width: `${netSavingsRate}%` }} />
          </div>
        </div>
      </div>

      {/* Transactions List Ledger */}
      <div className="xl:col-span-2 space-y-4">
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_24px_rgb(0,0,0,0.01)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-neutral-100 dark:border-neutral-850 pb-4 mb-5 gap-4">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-xs tracking-widest uppercase text-neutral-400 dark:text-neutral-500 font-sans">Capital Ledger ({filteredTransactions.length})</span>
            </div>
            
            {/* Filter controls */}
            <div className="flex items-center gap-2">
              <ListFilter size={13} className="text-neutral-405 dark:text-neutral-500" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-neutral-50 dark:bg-neutral-850 border border-neutral-200/50 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300 rounded-xl px-3.5 py-2.5 focus:border-neutral-300 dark:focus:border-neutral-750 cursor-pointer outline-none font-sans font-medium"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-3">
              <RefreshCw className="animate-spin text-neutral-400 dark:text-neutral-500" size={18} />
              <span className="text-xs text-neutral-400 font-mono">LOADING LEDGER STREAM...</span>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400 dark:text-neutral-500 font-mono">
              NO TRANSACTION MATRIX ENTRIES FOUND MATCHING SELECTION.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-850 max-h-[520px] overflow-y-auto pr-1.5 custom-scrollbar">
              {filteredTransactions.map((tx) => (
                <div key={tx.id} className="py-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-850/20 px-3 rounded-2xl transition-colors">
                  <div className="flex items-start gap-4">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs border ${
                      tx.type === "income" 
                        ? "bg-emerald-50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-950/30 text-emerald-600 dark:text-emerald-400 font-bold" 
                        : "bg-red-50 dark:bg-red-950/10 border-red-100 dark:border-red-950/30 text-red-500 dark:text-red-400 font-bold"
                    }`}>
                      {tx.type === "income" ? "+" : "-"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-xs font-bold text-neutral-900 dark:text-white tracking-tight">{tx.category}</span>
                        <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500">{tx.date}</span>
                      </div>
                      {tx.notes && <p className="text-xs text-neutral-500 dark:text-neutral-450 mt-1 leading-relaxed">{tx.notes}</p>}
                      {tx.tags && tx.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {tx.tags.map((tag, i) => (
                            <span key={i} className="text-[9px] font-mono bg-neutral-100 dark:bg-neutral-850 text-neutral-500 dark:text-neutral-400 border border-neutral-150 dark:border-neutral-800 py-0.5 px-2 rounded">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className={`text-xs font-bold font-mono block ${tx.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-red-500 dark:text-red-400"}`}>
                        {tx.type === "income" ? "+" : "-"}{formatMoney(tx.amount, primaryCurrency)}
                      </span>
                      {tx.originalCurrency && tx.originalCurrency !== primaryCurrency && tx.originalAmount !== undefined && (
                        <span className="text-[9px] font-mono text-neutral-400 dark:text-neutral-550 block mt-0.5">
                          In {tx.originalCurrency} ({tx.originalCurrency === "USD" ? "$" : tx.originalCurrency === "BDT" ? "৳" : ""}{tx.originalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteTransaction(tx.id)}
                      className="text-neutral-400 hover:text-red-500 dark:text-neutral-500 dark:hover:text-red-400 p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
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

      {/* Add Transaction form sidebar */}
      <div>
        <div className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 sticky top-6 shadow-[0_4px_24px_rgb(0,0,0,0.01)] text-left">
          <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-850 pb-3.5 mb-5">
            <span className="font-semibold text-xs font-sans tracking-widest uppercase text-neutral-400 dark:text-neutral-500">Document Entry</span>
            <PlusCircle size={14} className="text-neutral-400 dark:text-neutral-500" />
          </div>

          <form onSubmit={handleCreateTransaction} className="space-y-5 text-xs font-sans">
            {/* IO type switcher */}
            <div className="grid grid-cols-2 gap-2 bg-neutral-50 dark:bg-neutral-850 p-1 rounded-xl border border-neutral-150 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => { setType("expense"); setCategory("Food"); }}
                className={`py-2 px-3 rounded-lg text-center cursor-pointer font-bold text-[11px] transition-all ${
                  type === "expense" 
                    ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs" 
                    : "text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"
                }`}
              >
                Expense Mode
              </button>
              <button
                type="button"
                onClick={() => { setType("income"); setCategory("Salary"); }}
                className={`py-2 px-3 rounded-lg text-center cursor-pointer font-bold text-[11px] transition-all ${
                  type === "income" 
                    ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs" 
                    : "text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"
                }`}
              >
                Income Mode
              </button>
            </div>

            {/* Value & Currency Selector Group */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Amount</label>
                <span className="text-[10px] text-neutral-405 dark:text-neutral-500 font-mono">
                  Reporting: <span className="font-bold text-neutral-700 dark:text-neutral-300">{primaryCurrency}</span>
                </span>
              </div>
              <div className="relative flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400 dark:text-neutral-500 font-mono font-semibold text-xs">
                    {(SUPPORTED_CURRENCIES.find(c => c.code === txCurrency)?.symbol || "$")}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-neutral-400 dark:focus:border-neutral-700 rounded-xl py-3 pl-9 pr-4 text-neutral-850 dark:text-white text-sm outline-none transition-all font-semibold shadow-xs"
                  />
                </div>
                
                {/* Embedded Select Dropdown */}
                <select
                  value={txCurrency}
                  onChange={(e) => setTxCurrency(e.target.value)}
                  className="bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-neutral-400 dark:focus:border-neutral-700 text-neutral-750 dark:text-neutral-300 text-xs font-semibold rounded-xl px-2.5 py-3 outline-none cursor-pointer transition-colors max-w-[100px] shadow-xs"
                >
                  {SUPPORTED_CURRENCIES.map(cur => (
                    <option key={cur.code} value={cur.code}>{cur.code}</option>
                  ))}
                </select>
              </div>

              {/* Real-time conversion preview calculations */}
              {parseFloat(amount) > 0 && txCurrency !== primaryCurrency && (
                <div className="text-[10.5px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-100/60 dark:border-emerald-900/30 rounded-xl p-3 text-left mt-1.5 leading-tight">
                  Equivalent: <span className="font-bold">{formatMoney(convertAmount(parseFloat(amount), txCurrency, primaryCurrency, rates), primaryCurrency)}</span>
                </div>
              )}

              {/* Threshold sanity alert rules warning */}
              {warningMsg && (
                <div className="text-[10.5px] font-sans text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/10 border border-amber-100 dark:border-amber-900/30 rounded-xl p-3 mt-1.5 flex items-start gap-1.5 leading-tight text-left animate-fade-in">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
                  <span>{warningMsg}</span>
                </div>
              )}
            </div>

            {/* Category dropdown */}
            <div className="space-y-2">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Categorization</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-750 dark:text-neutral-300 rounded-xl py-3 px-3.5 text-xs focus:border-neutral-400 dark:focus:border-neutral-700 outline-none cursor-pointer shadow-xs font-sans font-medium"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Date entry */}
            <div className="space-y-2">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-555 tracking-wider">Date Pointer</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400 dark:text-neutral-500">
                  <Calendar size={13} />
                </span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 pl-9 pr-4 text-neutral-800 dark:text-white focus:border-neutral-400 dark:focus:border-neutral-700 outline-none font-sans text-xs shadow-xs"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-555 tracking-wider">Notes & Context</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-start pl-3.5 pt-3.5 text-neutral-400 dark:text-neutral-500">
                  <FileText size={13} />
                </span>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Transaction comments..."
                  rows={2.5}
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 pl-9 pr-4 text-neutral-855 dark:text-white focus:border-neutral-400 dark:focus:border-neutral-700 outline-none text-xs transition-all shadow-xs"
                />
              </div>
            </div>

            {/* Tags comma separated */}
            <div className="space-y-2">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-555 tracking-wider">Tags (Comma-Separated)</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400 dark:text-neutral-500">
                  <TagIcon size={12} strokeWidth={2.5} />
                </span>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="e.g. food, dinner, client"
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl py-3 pl-9 pr-4 text-neutral-855 dark:text-white focus:border-neutral-400 dark:focus:border-neutral-700 outline-none shadow-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-semibold py-3 px-4 rounded-xl text-center uppercase tracking-wider block shadow-sm cursor-pointer transition-all mt-6 border border-transparent dark:border-neutral-700/50"
            >
              Document Entry
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
