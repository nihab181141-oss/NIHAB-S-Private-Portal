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
    <div className="space-y-6">
      
      {/* Visual Header */}
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-neutral-150 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-[10px]">
            <div className="w-[34px] h-[34px] rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500">
              <Coins size={18} />
            </div>
            <h2 className="text-xl font-black text-neutral-900 font-sans tracking-tight">Finance Director</h2>
          </div>
          <p className="text-xs text-neutral-450 font-sans max-w-xl">
            A secure localized transaction framework. Write custom categories, log any custom currency metrics, and archive hosting, domain, study, or client flows securely via browser storage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenAddForm}
            id="open-add-transaction-btn"
            className="px-4 py-2.5 bg-neutral-900 text-white rounded-xl text-xs font-semibold hover:bg-neutral-800 transition-all flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <PlusCircle size={15} />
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
            className="p-3 bg-emerald-50 border border-emerald-150 rounded-xl text-xs text-emerald-800 flex items-center gap-2 font-medium"
          >
            <CheckCircle size={15} className="text-emerald-500 shrink-0" />
            <span>{actionDone}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Summary Panels - Matches Mockup Style */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Balance Card */}
        <div className="bg-white rounded-2xl p-5 border border-neutral-150 shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest font-sans">Available Pool Balance</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${balance >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {balance >= 0 ? "Surplus" : "Deficit"}
            </span>
          </div>
          <div className="mt-4">
            <span className={`text-3xl font-black block tracking-tight ${balance >= 0 ? "text-neutral-900" : "text-rose-600"}`}>
              {currencySymbol}{balance.toLocaleString()}
            </span>
            <span className="text-[10px] text-neutral-400 block mt-1 font-mono">Net operational portfolio reserves ({currencySymbol})</span>
          </div>
          <div className="absolute right-[-15px] bottom-[-15px] opacity-[0.03] text-neutral-900 pointer-events-none">
            <Coins size={120} />
          </div>
        </div>

        {/* Total Income Card */}
        <div className="bg-white rounded-2xl p-5 border border-neutral-150 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest font-sans">Total Collected Incomes</span>
            <div className="w-6 h-6 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-100">
              <ArrowUpRight size={13} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-emerald-600 block tracking-tight">
              {currencySymbol}{totalIncome.toLocaleString()}
            </span>
            <span className="text-[10px] text-neutral-400 block mt-1 font-mono">Manually archived positive cash inflows</span>
          </div>
        </div>

        {/* Total Expenses Card */}
        <div className="bg-white rounded-2xl p-5 border border-neutral-150 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest font-sans">Total Disbursed Expenses</span>
            <div className="w-6 h-6 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 border border-rose-100">
              <ArrowDownRight size={13} />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-[#d23f3f] block tracking-tight">
              {currencySymbol}{totalExpense.toLocaleString()}
            </span>
            <span className="text-[10px] text-neutral-400 block mt-1 font-mono">Manually recorded outflows (hosting, domains, etc.)</span>
          </div>
        </div>

      </div>

      {/* Primary Workspace Grid containing Form / Suggested Chooser alongside History list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Form panel or helper card depending on form opening status */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Record Transaction Form (Saves to LocalStorage) */}
          <div className="bg-white rounded-2xl border border-neutral-150 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-neutral-100 bg-neutral-50/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins size={14} className="text-neutral-500" />
                <h3 className="text-xs font-mono uppercase tracking-widest font-bold text-neutral-500">
                  {editingEntry ? "Modify Record Parameters" : "Log New Cash Movement"}
                </h3>
              </div>
              {editingEntry && (
                <button 
                  onClick={resetForm}
                  className="text-neutral-400 hover:text-neutral-600 text-[10px] font-mono flex items-center gap-1"
                >
                  <RotateCcw size={10} /> Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              
              {/* Type Switcher */}
              <div>
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-2 font-sans">Transaction Direction</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType("expense")}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      type === "expense"
                        ? "bg-rose-50 border-rose-200 text-rose-700 shadow-sm"
                        : "bg-white border-neutral-200 text-neutral-500 hover:bg-neutral-50"
                    }`}
                  >
                    <TrendingDown size={14} />
                    Expense Outflow
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("income")}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold tracking-wide flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      type === "income"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700 shadow-sm"
                        : "bg-white border-neutral-200 text-neutral-500 hover:bg-neutral-50"
                    }`}
                  >
                    <TrendingUp size={14} />
                    Income Inflow
                  </button>
                </div>
              </div>

              {/* Amount and Currency */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                  <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-1.5 font-sans">Currency</label>
                  <select
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="w-full bg-white border border-neutral-200 rounded-xl px-2.5 py-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 font-medium"
                  >
                    {CURRENCY_OPTIONS.map(opt => (
                      <option key={opt.symbol} value={opt.symbol}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-1.5 font-sans">Amount</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 500"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 font-bold text-neutral-900"
                  />
                </div>
              </div>

              {/* Description / Title / Source */}
              <div>
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-1.5 font-sans">
                  {type === "expense" ? "Product Title / Expense Description" : "Income Source / Title"}
                </label>
                <input
                  type="text"
                  required
                  placeholder={type === "expense" ? "Burger + Coke, .com domain, etc." : "Website project payment"}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-850"
                />
              </div>

              {/* Fully Customizable Category */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block font-sans">Category</label>
                  <span className="text-[9px] text-neutral-400 italic">Type anything</span>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Food, Hosting, Domain, Personal..."
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-850"
                />
                
                {/* Visual quick-selector pills */}
                <div className="mt-2.5 space-y-1.5">
                  <span className="text-[8.5px] uppercase tracking-wider text-neutral-400 block font-bold font-sans">Quick Category Suggestions:</span>
                  <div className="flex flex-wrap gap-1">
                    {allSuggestedCategories.slice(0, 10).map((catName) => (
                      <button
                        key={catName}
                        type="button"
                        onClick={() => setCategory(catName)}
                        className={`text-[9px] font-mono px-2 py-0.5 rounded-md border font-medium ${
                          category === catName
                            ? "bg-neutral-900 text-white border-neutral-900"
                            : "bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100"
                        }`}
                      >
                        {catName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Date */}
              <div>
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-1.5 font-sans">Manual Date</label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-850 font-medium"
                  />
                </div>
              </div>

              {/* Notes Fields */}
              <div>
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest block mb-1.5 font-sans">Memo Notes (Additional details)</label>
                <textarea
                  placeholder="Insert any transaction logs, receipt links, payment invoice records or client communication history here..."
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-white border border-neutral-200 rounded-xl p-3 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-850 resize-y"
                />
              </div>

              {/* Actions */}
              <button
                type="submit"
                id="submit-transaction-form-btn"
                className="w-full py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <PlusCircle size={14} />
                <span>{editingEntry ? "Apply Log Changes" : "Save Transaction"}</span>
              </button>

            </form>
          </div>

          {/* Quick instructions/Privacy indicator panel */}
          <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-150 space-y-2">
            <div className="flex items-center gap-1.5">
              <CheckCircle size={13} className="text-neutral-500" />
              <span className="text-[11px] font-mono font-bold tracking-wider text-neutral-600 uppercase">INTERCONNECTED SYSTEM ACTIVE</span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-relaxed font-sans">
              All transactions logged here are stored in your secure <b>Cloud Firestore</b> database. Any changes update your Net Worth history, ledger entries, AI recommendations, and diagnostics in real time across the portal.
            </p>
          </div>

        </div>

        {/* History List Side with fully detailed entries, filters, and search */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Header Filter Panel */}
          <div className="bg-white rounded-2xl p-4 border border-neutral-150 shadow-sm space-y-3.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-neutral-800">
                <Filter size={15} className="text-neutral-400" />
                <span className="text-xs font-bold font-sans">Filter & Search Ledger</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-440 font-semibold bg-neutral-50 px-2 py-0.5 border border-neutral-150 rounded-md">
                Showing {filteredEntries.length} of {entries.length} items
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-neutral-400" />
              <input
                type="text"
                placeholder="Search ledger entries description, category, or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-50 border border-neutral-200 rounded-xl pl-9 pr-4 py-2 text-xs font-sans focus:outline-none focus:ring-1 focus:ring-neutral-400 text-neutral-850"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Type Filter */}
              <div>
                <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-neutral-400 block mb-1">Log Category Direction</label>
                <div className="grid grid-cols-3 gap-1">
                  {["All", "expense", "income"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`py-1 text-[10px] font-mono rounded-lg border font-semibold capitalize transition-all cursor-pointer ${
                        typeFilter === t
                          ? "bg-neutral-900 border-neutral-900 text-white"
                          : "bg-neutral-50 border-neutral-200 text-neutral-500 hover:bg-neutral-100"
                      }`}
                    >
                      {t === "expense" ? "Expenses" : t === "income" ? "Income" : "All"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Category dropdown filter */}
              <div>
                <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-neutral-400 block mb-1">Custom Category Filter</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-lg px-2 py-1 text-[10px] font-medium"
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
              <div className="bg-white rounded-2xl p-10 border border-neutral-150 text-center space-y-3">
                <div className="w-12 h-12 bg-neutral-50 border border-neutral-150 rounded-full flex items-center justify-center text-neutral-450 mx-auto">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-800">Ledger Empty</h4>
                  <p className="text-xs text-neutral-450 max-w-sm mx-auto mt-1">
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
                    className="text-xs text-neutral-600 hover:text-neutral-950 underline font-mono font-medium inline-block"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredEntries.map((item) => (
                  <motion.div
                    key={item.id}
                    layoutId={item.id}
                    className="bg-white rounded-2xl border border-neutral-150 hover:border-neutral-300 transition-all p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex gap-3 items-start md:items-center">
                      {/* Left icon with green/red indicator */}
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                        item.type === "income"
                          ? "bg-emerald-50 border-emerald-100 text-emerald-600"
                          : "bg-rose-50 border-rose-100 text-[#d23f3f]"
                      }`}>
                        {item.type === "income" ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                      </div>

                      {/* Main Title, Category and Notes snippet */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-neutral-900 font-sans">{item.description}</span>
                          <span className="text-[9.5px] font-mono bg-neutral-100/80 border border-neutral-200 px-1.5 py-0.25 text-neutral-500 rounded">
                            {item.category}
                          </span>
                        </div>
                        {item.notes && (
                          <p className="text-[11px] text-neutral-400 line-clamp-1">{item.notes}</p>
                        )}
                        <div className="flex items-center gap-3 text-[10px] text-neutral-400 font-mono">
                          <span className="flex items-center gap-1">
                            <Calendar size={11} />
                            {item.date}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right side Amount and control buttons */}
                    <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-2.5 md:pt-0 border-neutral-100">
                      <div className="text-right">
                        <span className={`text-base font-black tracking-tight block ${
                          item.type === "income" ? "text-emerald-600" : "text-[#d23f3f]"
                        }`}>
                          {item.type === "income" ? "+" : "-"}{item.currencySymbol || "৳"}{item.amount.toLocaleString()}
                        </span>
                        <span className="text-[9px] text-neutral-400 uppercase font-mono tracking-wider">
                          Logged: {item.type}
                        </span>
                      </div>

                      {/* Manual operation context actions */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEditClick(item)}
                          className="w-7 h-7 bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-500 hover:text-neutral-700 rounded-lg flex items-center justify-center transition-all cursor-pointer"
                          title="Edit transaction parameters"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(item.id)}
                          className="w-7 h-7 bg-white hover:bg-red-50 border border-neutral-200 text-neutral-400 hover:text-red-600 rounded-lg flex items-center justify-center transition-all cursor-pointer"
                          title="Delete record archive"
                        >
                          <Trash2 size={13} />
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
