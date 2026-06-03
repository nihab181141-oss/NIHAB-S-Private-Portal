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
    <div id="ledger-tracker" className="grid grid-cols-1 xl:grid-cols-3 gap-6 text-neutral-800 font-sans text-left">
      {/* Dynamic Summary Cards */}
      <div className="xl:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Monthly Income Card */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block">Total Income</span>
            <span className="text-3xl font-extrabold text-emerald-600 mt-2 block">{formatMoney(totalIncome, primaryCurrency)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-500">
            <TrendingUp size={14} />
            <span>Active capital inflows ({primaryCurrency})</span>
          </div>
        </div>

        {/* Monthly Expense Card */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block">Total Expenses</span>
            <span className="text-3xl font-extrabold text-[#d23f3f] mt-2 block">{formatMoney(totalExpense, primaryCurrency)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-500">
            <TrendingDown size={14} />
            <span>Operational outflows ({primaryCurrency})</span>
          </div>
        </div>

        {/* Ledger Savings Rate Card */}
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden flex flex-col justify-between h-36 shadow-[0_8px_30px_rgb(0,0,0,0.012)]">
          <div>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest block">Savings Quotient</span>
            <span className="text-3xl font-extrabold text-neutral-900 mt-2 block">{netSavingsRate}%</span>
          </div>
          <div className="w-full bg-neutral-100 rounded-full h-2 mt-2">
            <div className="bg-neutral-400 h-2 rounded-full transition-all" style={{ width: `${netSavingsRate}%` }} />
          </div>
        </div>
      </div>

      {/* Transactions List Ledger */}
      <div className="xl:col-span-2 space-y-4">
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-neutral-100 pb-4 mb-4 gap-4">
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-sm tracking-widest uppercase text-neutral-400 font-sans">Capital Ledger ({filteredTransactions.length})</span>
            </div>
            
            {/* Filter controls */}
            <div className="flex items-center gap-2">
              <ListFilter size={14} className="text-neutral-400" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-white border border-neutral-200 text-xs text-neutral-700 rounded-xl px-3 py-2 focus:border-neutral-400 cursor-pointer outline-none font-sans"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-2">
              <RefreshCw className="animate-spin text-neutral-400" size={20} />
              <span className="text-xs text-neutral-400 font-mono">LOADING LEDGER STREAM...</span>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="py-16 text-center text-xs text-neutral-400 font-mono">
              NO TRANSACTION MATRIX ENTRIES FOUND MATCHING SELECTION.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
              {filteredTransactions.map((tx) => (
                <div key={tx.id} className="py-4 flex items-center justify-between hover:bg-neutral-50 px-2 rounded-2xl transition-colors">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs border ${
                      tx.type === "income" 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-600 font-bold" 
                        : "bg-red-50 border-red-100 text-red-550 font-bold"
                    }`}>
                      {tx.type === "income" ? "+" : "-"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-semibold text-neutral-900 tracking-tight">{tx.category}</span>
                        <span className="text-[10px] font-mono text-neutral-400">{tx.date}</span>
                      </div>
                      {tx.notes && <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{tx.notes}</p>}
                      {tx.tags && tx.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {tx.tags.map((tag, i) => (
                            <span key={i} className="text-[9px] font-mono bg-[#f4f4f4] text-neutral-500 border border-neutral-150 py-0.5 px-2 rounded-md">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className={`text-sm font-semibold font-mono block ${tx.type === "income" ? "text-emerald-600" : "text-[#d23f3f]"}`}>
                        {tx.type === "income" ? "+" : "-"}{formatMoney(tx.amount, primaryCurrency)}
                      </span>
                      {tx.originalCurrency && tx.originalCurrency !== primaryCurrency && tx.originalAmount !== undefined && (
                        <span className="text-[9px] font-mono text-neutral-400 block mt-0.5">
                          Entered in {tx.originalCurrency} ({tx.originalCurrency === "USD" ? "$" : tx.originalCurrency === "BDT" ? "৳" : ""}{tx.originalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteTransaction(tx.id)}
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

      {/* Add Transaction form sidebar */}
      <div>
        <div className="bg-white border border-neutral-200/80 rounded-[24px] p-6 sticky top-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3.5 mb-5">
            <span className="font-extrabold text-xs font-sans tracking-widest uppercase text-neutral-400">Document Entry</span>
            <PlusCircle size={15} className="text-neutral-400" />
          </div>

          <form onSubmit={handleCreateTransaction} className="space-y-4 text-xs font-sans">
            {/* IO type switcher */}
            <div className="grid grid-cols-2 gap-2 bg-neutral-50 p-1 rounded-xl border border-neutral-150">
              <button
                type="button"
                onClick={() => { setType("expense"); setCategory("Food"); }}
                className={`py-2 px-3 rounded-lg text-center cursor-pointer font-semibold text-xs transition-all ${
                  type === "expense" 
                    ? "bg-[#efefef] text-[#1a1a1a]" 
                    : "text-neutral-400 hover:text-neutral-700"
                }`}
              >
                Expense Mode
              </button>
              <button
                type="button"
                onClick={() => { setType("income"); setCategory("Salary"); }}
                className={`py-2 px-3 rounded-lg text-center cursor-pointer font-semibold text-xs transition-all ${
                  type === "income" 
                    ? "bg-[#efefef] text-[#1a1a1a]" 
                    : "text-neutral-400 hover:text-neutral-700"
                }`}
              >
                Income Mode
              </button>
            </div>

            {/* Value & Currency Selector Group */}
            <div className="space-y-1.5 text-left">
              <div className="flex items-center justify-between">
                <label className="block text-[10px] font-mono uppercase text-neutral-400 tracking-wider">Amount</label>
                <span className="text-[10px] text-neutral-400 font-mono">
                  Base: <span className="font-bold text-neutral-700">{primaryCurrency}</span>
                </span>
              </div>
              <div className="relative flex gap-2">
                <div className="relative flex-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400 font-mono font-medium text-xs">
                    {(SUPPORTED_CURRENCIES.find(c => c.code === txCurrency)?.symbol || "$")}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl py-2.5 pl-9 pr-4 text-neutral-800 text-sm outline-none transition-colors font-semibold"
                  />
                </div>
                
                {/* Embedded Select Dropdown */}
                <select
                  value={txCurrency}
                  onChange={(e) => setTxCurrency(e.target.value)}
                  className="bg-white border border-neutral-200 focus:border-neutral-400 text-neutral-750 text-xs font-semibold rounded-xl px-2 py-2.5 outline-none cursor-pointer transition-colors max-w-[100px]"
                >
                  {SUPPORTED_CURRENCIES.map(cur => (
                    <option key={cur.code} value={cur.code}>{cur.code}</option>
                  ))}
                </select>
              </div>

              {/* Real-time conversion preview calculations */}
              {parseFloat(amount) > 0 && txCurrency !== primaryCurrency && (
                <div className="text-[10.5px] font-mono text-emerald-600 bg-emerald-50/50 border border-emerald-100/65 rounded-xl p-2.5 text-left mt-1.5 leading-tight">
                  Equivalent: <span className="font-bold">{formatMoney(convertAmount(parseFloat(amount), txCurrency, primaryCurrency, rates), primaryCurrency)}</span>
                </div>
              )}

              {/* Threshold sanity alert rules warning */}
              {warningMsg && (
                <div className="text-[10.5px] font-sans text-amber-700 bg-amber-50 border border-amber-100 rounded-xl p-2.5 mt-1.5 flex items-start gap-1.5 leading-tight text-left">
                  <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-500" />
                  <span>{warningMsg}</span>
                </div>
              )}
            </div>

            {/* Category dropdown */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 tracking-wider">Categorization</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-white border border-neutral-200 text-neutral-750 rounded-xl py-2.5 px-3 text-xs focus:border-neutral-400 outline-none cursor-pointer"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Date entry */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 tracking-wider">Date Pointer</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400">
                  <Calendar size={13} />
                </span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl py-2.5 pl-9 pr-4 text-neutral-800 focus:border-neutral-400 outline-none font-sans"
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 tracking-wider">Notes & Context</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-start pl-3.5 pt-3 text-neutral-400">
                  <FileText size={13} />
                </span>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Transaction comments..."
                  rows={2}
                  className="w-full bg-white border border-neutral-200 rounded-xl py-2 px-4 pl-9 text-neutral-800 focus:border-neutral-400 outline-none text-xs transition-colors"
                />
              </div>
            </div>

            {/* Tags comma separated */}
            <div className="space-y-1.5">
              <label className="block text-[10px] font-mono uppercase text-neutral-400 tracking-wider">Tags (Comma-Separated)</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400">
                  <TagIcon size={12} strokeWidth={2.5} />
                </span>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="e.g. food, dinner, client"
                  className="w-full bg-white border border-neutral-200 rounded-xl py-2.5 pl-9 pr-4 text-neutral-800 focus:border-neutral-400 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-[#828282] hover:bg-[#6c6c6c] text-white font-bold py-3 px-4 rounded-xl text-center uppercase tracking-wider block shadow-sm cursor-pointer transition-colors mt-6"
            >
              Document Entry
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
