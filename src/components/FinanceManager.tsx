/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  PlusCircle, 
  Trash2, 
  Edit3, 
  DollarSign, 
  Calendar, 
  Tag as TagIcon, 
  FileText, 
  TrendingUp, 
  TrendingDown, 
  Coins, 
  Filter, 
  ArrowUpRight, 
  ArrowDownRight, 
  RotateCcw,
  CheckCircle,
  HelpCircle,
  Search,
  BookOpen
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount } from "../utils/currency";
import { FinancialTransaction } from "../types";

export interface LocalFinanceEntry {
  id: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  description: string; // custom title or source
  date: string;
  notes: string;
  currencySymbol: string;
  createdAt: string;
}

const POPULAR_CATEGORIES = [
  "Food", "Hosting", "Domain", "Travel", "Personal", "Business", "Client Payment", "Software SaaS", "Office Utilities", "Health", "Hardware", "Freelancing"
];

const CURRENCY_OPTIONS = [
  { symbol: "৳", label: "BDT (৳)" },
  { symbol: "$", label: "USD ($)" },
  { symbol: "€", label: "EUR (€)" },
  { symbol: "£", label: "GBP (£)" },
  { symbol: "₹", label: "INR (₹)" }
];

const currencySymbolToCode: Record<string, string> = {
  "৳": "BDT",
  "$": "USD",
  "€": "EUR",
  "£": "GBP",
  "₹": "INR"
};

const currencyCodeToSymbol: Record<string, string> = {
  "BDT": "৳",
  "USD": "$",
  "EUR": "€",
  "GBP": "£",
  "INR": "₹"
};

interface FinanceManagerProps {
  userId: string;
  transactions: FinancialTransaction[];
}

export default function FinanceManager({ userId, transactions }: FinanceManagerProps) {
  const { rates, primaryCurrency } = useCurrency();
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [editingEntry, setEditingEntry] = useState<LocalFinanceEntry | null>(null);

  // Map the centralized, real-time firestore transactions to LocalFinanceEntry structure
  const entries: LocalFinanceEntry[] = (transactions || []).map(t => ({
    id: t.id,
    amount: t.originalAmount ?? t.amount,
    type: t.type,
    category: t.category,
    description: t.description || t.notes || "Untitled Transaction",
    date: t.date,
    notes: t.notes || "",
    currencySymbol: currencyCodeToSymbol[t.originalCurrency || "USD"] || "$",
    createdAt: t.createdAt
  }));

  // Form parameters
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState("৳");

  // Filter & Search parameters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");

  // Success indicator for user actions
  const [actionDone, setActionDone] = useState<string | null>(null);

  // Triggers action success bubble
  const triggerSuccess = (msg: string) => {
    setActionDone(msg);
    setTimeout(() => setActionDone(null), 3050);
  };

  const resetForm = () => {
    setAmount("");
    setType("expense");
    setCategory("");
    setDescription("");
    setDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setEditingEntry(null);
  };

  const handleOpenAddForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleEditClick = (entry: LocalFinanceEntry) => {
    setEditingEntry(entry);
    setAmount(entry.amount.toString());
    setType(entry.type);
    setCategory(entry.category);
    setDescription(entry.description);
    setDate(entry.date);
    setNotes(entry.notes || "");
    setCurrencySymbol(entry.currencySymbol || "৳");
    setIsFormOpen(true);
  };

  const handleDeleteClick = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this entry?")) {
      try {
        await deleteDoc(doc(db, "users", userId, "transactions", id));
        triggerSuccess("Entry deleted successfully");
      } catch (err: any) {
        console.error(err);
        handleFirestoreError(err, OperationType.DELETE, `users/${userId}/transactions/${id}`);
      }
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert("Please enter a valid amount greater than 0.");
      return;
    }
    if (!category.trim()) {
      alert("Please provide a category.");
      return;
    }
    if (!description.trim()) {
      alert("Please specify a description/title.");
      return;
    }

    const currencyCode = currencySymbolToCode[currencySymbol] || "BDT";
    const convertedAmount = convertAmount(numAmount, currencyCode, primaryCurrency, rates);

    if (editingEntry) {
      // Edit mode
      const txId = editingEntry.id;
      const docRef = doc(db, "users", userId, "transactions", txId);

      const updatedTx: FinancialTransaction = {
        id: txId,
        amount: convertedAmount,
        originalAmount: numAmount,
        originalCurrency: currencyCode,
        type,
        category: category.trim(),
        notes: notes.trim(),
        description: description.trim(),
        date,
        tags: [],
        createdAt: editingEntry.createdAt || new Date().toISOString()
      };

      try {
        await setDoc(docRef, updatedTx);
        triggerSuccess("Entry updated successfully");
      } catch (err: any) {
        console.error(err);
        handleFirestoreError(err, OperationType.WRITE, `users/${userId}/transactions/${txId}`);
      }
    } else {
      // Create mode
      const id = "tx_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
      const docRef = doc(db, "users", userId, "transactions", id);

      const newTx: FinancialTransaction = {
        id,
        amount: convertedAmount,
        originalAmount: numAmount,
        originalCurrency: currencyCode,
        type,
        category: category.trim(),
        notes: notes.trim(),
        description: description.trim(),
        date,
        tags: [],
        createdAt: new Date().toISOString()
      };

      try {
        await setDoc(docRef, newTx);
        triggerSuccess("New transaction logged!");
      } catch (err: any) {
        console.error(err);
        handleFirestoreError(err, OperationType.WRITE, `users/${userId}/transactions/${id}`);
      }
    }

    setIsFormOpen(false);
    resetForm();
  };

  // Category list selector choices
  const existingCategoriesInDb = Array.from(new Set(entries.map(e => e.category).filter(Boolean)));
  const allSuggestedCategories = Array.from(new Set([...POPULAR_CATEGORIES, ...existingCategoriesInDb]));

  // Totals calculations
  const totalIncome = entries
    .filter(e => e.type === "income")
    .reduce((sum, e) => sum + e.amount, 0);

  const totalExpense = entries
    .filter(e => e.type === "expense")
    .reduce((sum, e) => sum + e.amount, 0);

  const balance = totalIncome - totalExpense;

  // Filter logic
  const filteredEntries = entries.filter(e => {
    const matchesSearch = 
      e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.notes.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = categoryFilter === "All" || e.category === categoryFilter;
    const matchesType = typeFilter === "All" || e.type === typeFilter;

    return matchesSearch && matchesCategory && matchesType;
  });

  return (
    <div className="space-y-8 text-neutral-800 dark:text-neutral-200 font-sans text-left max-w-5xl mx-auto pb-12 animate-fade-in">
      
      {/* Visual Header */}
      <div className="bg-white dark:bg-neutral-900 rounded-3xl p-6 md:p-8 border border-neutral-150 dark:border-neutral-850 shadow-[0_4px_12px_rgb(0,0,0,0.01)] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/15 border border-orange-100 dark:border-orange-950/30 flex items-center justify-center text-orange-500">
              <Coins size={16} />
            </div>
            <h2 className="text-lg font-bold text-neutral-900 dark:text-white font-sans tracking-tight">Finance Director</h2>
          </div>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 font-sans max-w-xl">
            A secure localized transaction framework. Write custom categories, log any custom currency metrics, and archive hosting, domain, study, or client flows securely via browser storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenAddForm}
            id="open-add-transaction-btn"
            className="px-4 py-2.5 bg-neutral-900 hover:bg-neutral-850 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer shadow-xs border border-transparent dark:border-neutral-700/50"
          >
            <PlusCircle size={14} />
            <span>Record Transaction</span>
          </button>
        </div>
      </div>

      {/* Success Notification Alert */}
      <AnimatePresence>
        {actionDone && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-emerald-50 dark:bg-emerald-950/15 border border-emerald-100 dark:border-emerald-950/30 rounded-2xl text-xs text-emerald-800 dark:text-emerald-400 flex items-center gap-2.5 font-semibold"
          >
            <CheckCircle size={14} className="text-emerald-505 shrink-0" />
            <span>{actionDone}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Summary Panels - Matches Mockup Style */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Balance Card */}
        <div className="bg-white dark:bg-neutral-900 rounded-3xl p-6 border border-neutral-150 dark:border-neutral-850 shadow-[0_4px_12px_rgb(0,0,0,0.01)] flex flex-col justify-between relative overflow-hidden h-36">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest font-sans">Available Pool Balance</span>
            <span className={`text-[9px] px-2 py-0.5 rounded-md font-mono font-bold uppercase ${balance >= 0 ? "bg-emerald-50 dark:bg-emerald-950/15 text-emerald-700 dark:text-emerald-400 border border-emerald-100/50 dark:border-emerald-950/30" : "bg-rose-50 dark:bg-rose-950/15 text-rose-700 dark:text-rose-400 border border-rose-100/50 dark:border-rose-950/30"}`}>
              {balance >= 0 ? "Surplus" : "Deficit"}
            </span>
          </div>
          <div className="mt-2">
            <span className={`text-3xl font-bold block tracking-tight font-sans ${balance >= 0 ? "text-neutral-905 dark:text-white" : "text-rose-600 dark:text-rose-400"}`}>
              {currencySymbol}{balance.toLocaleString()}
            </span>
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block mt-1 font-sans">Net operational portfolio reserves ({currencySymbol})</span>
          </div>
          <div className="absolute right-[-15px] bottom-[-15px] opacity-[0.03] text-neutral-900 dark:text-white pointer-events-none">
            <Coins size={120} />
          </div>
        </div>

        {/* Total Income Card */}
        <div className="bg-white dark:bg-neutral-900 rounded-3xl p-6 border border-neutral-150 dark:border-neutral-850 shadow-[0_4px_12px_rgb(0,0,0,0.01)] flex flex-col justify-between h-36">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest font-sans">Total Incomes</span>
            <div className="w-6 h-6 rounded-lg bg-emerald-55 dark:bg-emerald-950/15 flex items-center justify-center text-emerald-600 dark:text-emerald-450 border border-emerald-100 dark:border-emerald-950/30">
              <ArrowUpRight size={13} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 block tracking-tight font-sans">
              {currencySymbol}{totalIncome.toLocaleString()}
            </span>
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block mt-1 font-sans">Manually archived positive cash inflows</span>
          </div>
        </div>

        {/* Total Expenses Card */}
        <div className="bg-white dark:bg-neutral-900 rounded-3xl p-6 border border-neutral-150 dark:border-neutral-850 shadow-[0_4px_12px_rgb(0,0,0,0.01)] flex flex-col justify-between h-36">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest font-sans">Total Expenses</span>
            <div className="w-6 h-6 rounded-lg bg-rose-50 dark:bg-rose-950/15 flex items-center justify-center text-rose-600 dark:text-rose-450 border border-rose-100 dark:border-rose-950/30">
              <ArrowDownRight size={13} />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-3xl font-bold text-rose-650 dark:text-rose-400 block tracking-tight font-sans">
              {currencySymbol}{totalExpense.toLocaleString()}
            </span>
            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 block mt-1 font-sans">Recorded outflows (hosting, domains, etc.)</span>
          </div>
        </div>

      </div>

      {/* Primary Workspace Grid containing Form / Suggested Chooser alongside History list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* Form panel or helper card depending on form opening status */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Record Transaction Form (Saves to LocalStorage) */}
          <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-150 dark:border-neutral-850 shadow-[0_4px_12px_rgb(0,0,0,0.01)] overflow-hidden text-left">
            <div className="p-5 border-b border-neutral-100 dark:border-neutral-850 bg-neutral-50/60 dark:bg-neutral-950/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins size={14} className="text-neutral-400" />
                <h3 className="text-[10px] font-mono uppercase tracking-widest font-bold text-neutral-405 dark:text-neutral-500">
                  {editingEntry ? "Modify Parameters" : "Log New Cash Movement"}
                </h3>
              </div>
              {editingEntry && (
                <button 
                  onClick={resetForm}
                  className="text-neutral-400 hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300 text-[10px] font-mono flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw size={10} /> Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 md:p-6 space-y-4 text-xs font-sans">
              
              {/* Type Switcher */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Transaction Direction</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType("expense")}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      type === "expense"
                        ? "bg-rose-50 dark:bg-rose-950/15 border-rose-200 dark:border-rose-950/30 text-rose-700 dark:text-rose-400 shadow-xs"
                        : "bg-white dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50"
                    }`}
                  >
                    <TrendingDown size={14} />
                    Expense Outflow
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("income")}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      type === "income"
                        ? "bg-emerald-50 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-950/30 text-emerald-700 dark:text-emerald-400 shadow-xs"
                        : "bg-white dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50"
                    }`}
                  >
                    <TrendingUp size={14} />
                    Income Inflow
                  </button>
                </div>
              </div>

              {/* Amount and Currency */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1 space-y-1.5">
                  <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Currency</label>
                  <select
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-955 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-2.5 text-xs font-sans focus:border-neutral-450 outline-none font-semibold cursor-pointer shadow-xs"
                  >
                    {CURRENCY_OPTIONS.map(opt => (
                      <option key={opt.symbol} value={opt.symbol}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 space-y-1.5">
                  <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Amount</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 500"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-955 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs font-sans focus:border-neutral-450 outline-none font-bold text-neutral-900 dark:text-white shadow-xs"
                  />
                </div>
              </div>

              {/* Description / Title / Source */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">
                  {type === "expense" ? "Product Title / Outflow Description" : "Income Source / Title"}
                </label>
                <input
                  type="text"
                  required
                  placeholder={type === "expense" ? "MacBook Pro, server hosting, etc." : "Website project payout"}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-white dark:bg-neutral-955 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs font-sans focus:border-neutral-450 outline-none text-neutral-800 dark:text-white font-medium shadow-xs"
                />
              </div>

              {/* Fully Customizable Category */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Category</label>
                  <span className="text-[9px] text-neutral-400 dark:text-neutral-500 italic">Custom tag list</span>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Food, Hosting, Domain, Personal..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-white dark:bg-neutral-955 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs font-sans focus:border-neutral-450 outline-none text-neutral-800 dark:text-white font-medium shadow-xs"
                />
                
                {/* Visual quick-selector pills */}
                <div className="mt-2 space-y-1.5">
                  <span className="text-[9px] uppercase tracking-wider text-neutral-400 dark:text-neutral-505 block font-bold font-sans">Quick Category Suggestions</span>
                  <div className="flex flex-wrap gap-1">
                    {allSuggestedCategories.slice(0, 10).map((catName) => (
                      <button
                        key={catName}
                        type="button"
                        onClick={() => setCategory(catName)}
                        className={`text-[9.5px] font-sans px-2.5 py-1 rounded-lg border font-semibold transition-all cursor-pointer ${
                          category === catName
                            ? "bg-neutral-900 border-neutral-900 dark:bg-neutral-800 dark:border-neutral-700 text-white"
                            : "bg-neutral-50 dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:border-neutral-400"
                        }`}
                      >
                        {catName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Date */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Manual Date</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-white dark:bg-neutral-955 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs font-sans focus:border-neutral-450 outline-none text-neutral-850 dark:text-white font-medium shadow-xs"
                />
              </div>

              {/* Notes Fields */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">Memo Notes (Additional details)</label>
                <textarea
                  placeholder="Insert any transaction logs, receipt links, payment invoice records or client communication history here..."
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-white dark:bg-neutral-955 border border-neutral-200 dark:border-neutral-800 rounded-xl p-3 text-xs font-sans focus:border-neutral-450 outline-none text-neutral-850 dark:text-white resize-y shadow-xs"
                />
              </div>

              {/* Actions */}
              <button
                type="submit"
                id="submit-transaction-form-btn"
                className="w-full py-3 bg-neutral-900 hover:bg-neutral-850 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs mt-4 border border-transparent dark:border-neutral-700/50"
              >
                <PlusCircle size={14} />
                <span>{editingEntry ? "Apply Log Changes" : "Save Transaction"}</span>
              </button>

            </form>
          </div>

          {/* Quick instructions/Privacy indicator panel */}
          <div className="bg-neutral-50 dark:bg-neutral-950/10 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850 space-y-1.5 text-left text-xs">
            <div className="flex items-center gap-1.5">
              <CheckCircle size={13} className="text-emerald-505" />
              <span className="text-[9px] font-mono font-bold tracking-wider text-neutral-600 dark:text-neutral-400 uppercase">INTERCONNECTED SYSTEM ACTIVE</span>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 leading-normal font-sans">
              All transactions logged here are stored in your secure <b>Cloud Firestore</b> database. Any changes update your Net Worth history, ledger entries, AI recommendations, and diagnostics in real time across the portal.
            </p>
          </div>

        </div>

        {/* History List Side with fully detailed entries, filters, and search */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Header Filter Panel */}
          <div className="bg-white dark:bg-neutral-900 rounded-3xl p-5 md:p-6 border border-neutral-150 dark:border-neutral-850 shadow-[0_4px_12px_rgb(0,0,0,0.01)] space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200">
                <Filter size={15} className="text-neutral-400" />
                <span className="text-xs font-semibold font-sans">Filter & Search Ledger</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-500 font-bold bg-neutral-50 dark:bg-neutral-950/10 px-2.5 py-1 border border-neutral-150 dark:border-neutral-850 rounded-lg self-start">
                Showing {filteredEntries.length} of {entries.length} items
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
              <input
                type="text"
                placeholder="Search ledger entries description, category, or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl pl-9.5 pr-4 py-2.5 text-xs font-sans focus:outline-none focus:border-neutral-400 text-neutral-850 dark:text-white shadow-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Type Filter */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-1">Log Category Direction</label>
                <div className="grid grid-cols-3 gap-1">
                  {["All", "expense", "income"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`py-1.5 text-[10px] font-mono rounded-lg border font-semibold capitalize transition-all cursor-pointer ${
                        typeFilter === t
                          ? "bg-neutral-900 border-neutral-900 dark:bg-neutral-800 dark:border-neutral-700 text-white"
                          : "bg-neutral-50 dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:border-neutral-400"
                      }`}
                    >
                      {t === "expense" ? "Expenses" : t === "income" ? "Income" : "All"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Category dropdown filter */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 block mb-1">Custom Category Filter</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-white rounded-lg px-2 py-1.5 text-[10px] font-semibold cursor-pointer outline-none focus:border-neutral-400"
                >
                  <option value="All">All Categories</option>
                  {existingCategoriesInDb.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Dynamic History List panels */}
          <div className="space-y-3">
            {filteredEntries.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-3xl p-10 border border-neutral-150 dark:border-neutral-850 text-center space-y-4">
                <div className="w-12 h-12 bg-neutral-50 dark:bg-neutral-950/10 border border-neutral-150 dark:border-neutral-850 rounded-full flex items-center justify-center text-neutral-400 mx-auto">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-800 dark:text-white">Ledger Empty</h4>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500 max-w-xs mx-auto mt-1">
                    No transactions matched your current selector parameters. Clear search or log a new manual transaction in the card panel.
                  </p>
                </div>
                {(searchQuery || categoryFilter !== "All" || typeFilter !== "All") && (
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      setCategoryFilter("All");
                      setTypeFilter("All");
                    }}
                    className="text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 underline font-mono font-bold inline-block cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1.5 custom-scrollbar">
                {filteredEntries.map((item) => (
                  <motion.div
                    key={item.id}
                    layoutId={item.id}
                    className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-150 dark:border-neutral-850 hover:border-neutral-300 dark:hover:border-neutral-750 transition-colors p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left"
                  >
                    <div className="flex gap-3 items-center">
                      {/* Left icon with green/red indicator */}
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                        item.type === "income"
                          ? "bg-emerald-50 dark:bg-emerald-950/15 border-emerald-100 dark:border-emerald-950/30 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-50 dark:bg-rose-950/15 border-rose-100 dark:border-rose-950/30 text-rose-650 dark:text-rose-450"
                      }`}>
                        {item.type === "income" ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                      </div>

                      {/* Main Title, Category and Notes snippet */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-neutral-900 dark:text-white font-sans">{item.description}</span>
                          <span className="text-[9.5px] font-mono bg-neutral-100/80 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 px-1.5 py-0.25 text-neutral-500 dark:text-neutral-405 rounded">
                            {item.category}
                          </span>
                        </div>
                        {item.notes && (
                          <p className="text-[11px] text-neutral-400 dark:text-neutral-500 line-clamp-1">{item.notes}</p>
                        )}
                        <div className="flex items-center gap-3 text-[10px] text-neutral-400 dark:text-neutral-505 font-mono">
                          <span className="flex items-center gap-1">
                            <Calendar size={11} />
                            {item.date}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right side Amount and control buttons */}
                    <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-neutral-100 dark:border-neutral-850">
                      <div className="text-left sm:text-right">
                        <span className={`text-sm font-bold tracking-tight block ${
                          item.type === "income" ? "text-emerald-600 dark:text-emerald-450" : "text-rose-655 dark:text-rose-450"
                        }`}>
                          {item.type === "income" ? "+" : "-"}{item.currencySymbol || "৳"}{item.amount.toLocaleString()}
                        </span>
                        <span className="text-[9px] text-neutral-400 dark:text-neutral-505 uppercase font-mono tracking-wider">
                          {item.type}
                        </span>
                      </div>

                      {/* Manual operation context actions */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleEditClick(item)}
                          className="w-7.5 h-7.5 bg-white dark:bg-neutral-850 hover:bg-neutral-50 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 rounded-lg flex items-center justify-center transition-all cursor-pointer"
                          title="Edit transaction parameters"
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(item.id)}
                          className="w-7.5 h-7.5 bg-white dark:bg-neutral-850 hover:bg-red-50/10 dark:hover:bg-red-950/20 border border-neutral-200 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500 hover:text-red-600 rounded-lg flex items-center justify-center transition-all cursor-pointer"
                          title="Delete record archive"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                  </motion.div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
