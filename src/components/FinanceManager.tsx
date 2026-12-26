/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Edit3,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  RotateCcw,
  CheckCircle2,
  Search,
  Coins,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  saveCollectionItem,
  deleteCollectionItem,
  subscribeLocalProfile,
} from "../services/localStore";
import { getCategoriesForType, saveCustomCategory } from "../utils/categories";
import { useCurrency } from "../context/CurrencyContext";
import { convertAmount, formatMoney, SUPPORTED_CURRENCIES } from "../utils/currency";
import { FinancialTransaction, UserProfile } from "../types";

export interface LocalFinanceEntry {
  id: string;
  amount: number;
  originalAmount: number;
  originalCurrency: string;
  type: "income" | "expense";
  category: string;
  description: string;
  date: string;
  notes: string;
  currencySymbol: string;
  createdAt: string;
}

const POPULAR_CATEGORIES = [
  "Food",
  "Hosting",
  "Domain",
  "Travel",
  "Personal",
  "Business",
  "Client Payment",
  "Software SaaS",
  "Office Utilities",
  "Health",
  "Hardware",
  "Freelancing",
];

const CURRENCY_OPTIONS = [
  { symbol: "৳", label: "BDT (৳)" },
  { symbol: "$", label: "USD ($)" },
  { symbol: "€", label: "EUR (€)" },
];

const currencySymbolToCode: Record<string, string> = {
  "৳": "BDT",
  "$": "USD",
  "€": "EUR",
};

const currencyCodeToSymbol: Record<string, string> = {
  BDT: "৳",
  USD: "$",
  EUR: "€",
};

interface FinanceManagerProps {
  transactions: FinancialTransaction[];
}

export default function FinanceManager({ transactions }: FinanceManagerProps) {
  const { rates, primaryCurrency, inputCurrency, setSystemCurrencies } = useCurrency();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [editingEntry, setEditingEntry] = useState<LocalFinanceEntry | null>(null);

  useEffect(() => {
    const unsub = subscribeLocalProfile(setProfile);
    return () => unsub();
  }, []);

  const entries: LocalFinanceEntry[] = (transactions || []).map((t) => {
    const origCur = t.originalCurrency || "USD";
    const origAmt = t.originalAmount !== undefined ? t.originalAmount : t.amount;
    const displayAmt =
      t.originalAmount !== undefined && t.originalCurrency
        ? convertAmount(t.originalAmount, t.originalCurrency, primaryCurrency, rates)
        : t.amount;
    return {
      id: t.id,
      amount: displayAmt,
      originalAmount: origAmt,
      originalCurrency: origCur,
      type: t.type,
      category: t.category,
      description: t.description || t.notes || "Untitled Transaction",
      date: t.date,
      notes: t.notes || "",
      currencySymbol: currencyCodeToSymbol[origCur] || "$",
      createdAt: t.createdAt,
    };
  });

  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState(
    currencyCodeToSymbol[inputCurrency] || "৳"
  );

  useEffect(() => {
    if (!editingEntry) {
      setCurrencySymbol(currencyCodeToSymbol[inputCurrency] || "৳");
    }
  }, [inputCurrency, editingEntry]);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [actionDone, setActionDone] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const triggerSuccess = (msg: string) => {
    setActionDone(msg);
    setTimeout(() => setActionDone(null), 2800);
  };

  const resetForm = () => {
    setAmount("");
    setType("expense");
    setCategory("");
    setDescription("");
    setDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setEditingEntry(null);
    setFormError(null);
  };

  const handleEditClick = (entry: LocalFinanceEntry) => {
    setEditingEntry(entry);
    setAmount(entry.originalAmount.toString());
    setType(entry.type);
    setCategory(entry.category);
    setDescription(entry.description);
    setDate(entry.date);
    setNotes(entry.notes || "");
    setCurrencySymbol(entry.currencySymbol || currencyCodeToSymbol[primaryCurrency] || "৳");
    setFormError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteClick = (id: string) => {
    if (!window.confirm("Delete this entry?")) return;
    deleteCollectionItem("transactions", id);
    triggerSuccess("Entry deleted");
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setFormError("Enter a valid amount greater than 0.");
      return;
    }
    if (!category.trim()) {
      setFormError("Please enter a category.");
      return;
    }
    if (!description.trim()) {
      setFormError("Please enter a title or description.");
      return;
    }

    const currencyCode = currencySymbolToCode[currencySymbol] || "BDT";
    const convertedAmount = convertAmount(numAmount, currencyCode, primaryCurrency, rates);

    const txId = editingEntry
      ? editingEntry.id
      : "tx_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);

    const savedCategory = saveCustomCategory(type, category.trim()) || category.trim();

    const payload: FinancialTransaction = {
      id: txId,
      amount: convertedAmount,
      originalAmount: numAmount,
      originalCurrency: currencyCode,
      type,
      category: savedCategory,
      notes: notes.trim(),
      description: description.trim(),
      date,
      tags: [],
      createdAt: editingEntry?.createdAt || new Date().toISOString(),
    };

    saveCollectionItem("transactions", payload);
    triggerSuccess(editingEntry ? "Entry updated" : "Transaction saved");
    resetForm();
  };

  const existingCategories = Array.from(new Set(entries.map((e) => e.category).filter(Boolean)));
  const typedCategories = getCategoriesForType(type, profile);
  const allSuggestedCategories = Array.from(
    new Set([...typedCategories, ...POPULAR_CATEGORIES, ...existingCategories])
  );

  const totalIncome = entries.filter((e) => e.type === "income").reduce((s, e) => s + e.amount, 0);
  const totalExpense = entries.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);
  const balance = totalIncome - totalExpense;

  const filteredEntries = entries.filter((e) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      e.description.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q) ||
      e.notes.toLowerCase().includes(q);
    const matchesCategory = categoryFilter === "All" || e.category === categoryFilter;
    const matchesType = typeFilter === "All" || e.type === typeFilter;
    return matchesSearch && matchesCategory && matchesType;
  });

  return (
    <div className="space-y-6 text-ink pb-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            Finance Manager
          </h1>
          <p className="text-[14px] text-ink-secondary mt-1">
            Create, edit, search, and categorize income and expenses in {primaryCurrency}.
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

      <AnimatePresence>
        {actionDone && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-4 rounded-[20px] bg-positive-bg text-positive text-[13px] font-medium flex items-center gap-2.5"
          >
            <CheckCircle2 size={16} />
            <span>{actionDone}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="os-card-white p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[126px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between text-[13px] font-medium text-ink-secondary">
            <span>Pool Balance</span>
            <Coins size={16} className="text-ink shrink-0" />
          </div>
          <div
            className={`os-kpi text-[clamp(1.4rem,3.8vw,1.9rem)] mt-3 break-words ${
              balance >= 0 ? "text-ink" : "text-negative"
            }`}
          >
            {formatMoney(balance, primaryCurrency)}
          </div>
        </div>

        <div className="os-card-sage p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[126px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between text-[13px] font-medium text-ink-secondary">
            <span>Total Income</span>
            <ArrowUpRight size={16} className="text-positive shrink-0" />
          </div>
          <div className="os-kpi text-[clamp(1.4rem,3.8vw,1.9rem)] text-positive mt-3 break-words">
            {formatMoney(totalIncome, primaryCurrency)}
          </div>
        </div>

        <div className="os-card-sage p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[126px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between text-[13px] font-medium text-ink-secondary">
            <span>Total Expenses</span>
            <ArrowDownRight size={16} className="text-negative shrink-0" />
          </div>
          <div className="os-kpi text-[clamp(1.4rem,3.8vw,1.9rem)] text-negative mt-3 break-words">
            {formatMoney(totalExpense, primaryCurrency)}
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form Card */}
        <section className="lg:col-span-5 os-card-white p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
              {editingEntry ? "Edit Transaction" : "Log Cash Flow"}
            </h2>
            {editingEntry && (
              <button
                onClick={resetForm}
                className="text-[12px] text-ink-secondary hover:text-ink flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} />
                Cancel
              </button>
            )}
          </div>

          {formError && (
            <div className="mb-4 p-3 rounded-[14px] bg-negative-bg text-negative text-[12px] font-medium">
              {formError}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-sage-soft">
              <button
                type="button"
                onClick={() => setType("expense")}
                className={`py-2.5 rounded-[12px] text-[13px] font-medium cursor-pointer transition-all ${
                  type === "expense" ? "bg-card text-ink font-semibold shadow-xs" : "text-ink-secondary"
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setType("income")}
                className={`py-2.5 rounded-[12px] text-[13px] font-medium cursor-pointer transition-all ${
                  type === "income" ? "bg-card text-ink font-semibold shadow-xs" : "text-ink-secondary"
                }`}
              >
                Income
              </button>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5">
              <div className="min-[380px]:col-span-1 space-y-1.5">
                <label className="text-[12px] font-medium text-ink-secondary block">Currency</label>
                <select
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  className="os-input w-full px-2.5 py-3 text-[13px] font-medium cursor-pointer"
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.symbol} value={opt.symbol}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-[380px]:col-span-2 space-y-1.5">
                <label className="text-[12px] font-medium text-ink-secondary block">Amount</label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="500"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="os-input w-full px-4 py-3 text-[15px] font-semibold tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-secondary block">
                {type === "expense" ? "Title / Item" : "Income Source"}
              </label>
              <input
                type="text"
                required
                placeholder={type === "expense" ? "Server hosting, lunch…" : "Client payout…"}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="os-input w-full px-3.5 py-3 text-[14px]"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-medium text-ink-secondary block">Category</label>
              <input
                type="text"
                required
                placeholder="Food, Hosting, Freelancing…"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="os-input w-full px-3.5 py-3 text-[14px]"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {allSuggestedCategories.slice(0, 12).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                      category === cat
                        ? "bg-nav text-white"
                        : "bg-sage-soft text-ink-secondary hover:bg-sage-hover hover:text-ink"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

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

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-secondary block">Memo Notes</label>
              <textarea
                placeholder="Receipt links, details…"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="os-input w-full px-3.5 py-2.5 text-[14px] resize-none"
              />
            </div>

            <button
              type="submit"
              className="os-btn-primary w-full py-3.5 px-5 text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus size={17} />
              <span>{editingEntry ? "Update Entry" : "Save Transaction"}</span>
            </button>
          </form>
        </section>

        {/* Search, Filter & List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="os-card-sage-soft p-4 sm:p-5 space-y-3.5">
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                placeholder="Search title, category, or notes…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="os-input w-full pl-10 pr-4 py-2.5 text-[14px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-[14px] bg-black/5 dark:bg-white/8">
                {["All", "expense", "income"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1.5 rounded-[10px] text-[12px] font-medium cursor-pointer transition-colors ${
                      typeFilter === t ? "bg-card text-ink shadow-xs font-semibold" : "text-ink-secondary"
                    }`}
                  >
                    {t === "All" ? "All" : t === "expense" ? "Expenses" : "Income"}
                  </button>
                ))}
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="os-input px-3 py-2 text-[13px] font-medium cursor-pointer"
              >
                <option value="All">All Categories</option>
                {existingCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="os-card-sage-soft p-10 text-center space-y-3">
              <p className="text-[15px] font-medium text-ink">No matching records</p>
              <p className="text-[13px] text-ink-secondary">
                Adjust your filters or add a new transaction.
              </p>
              {(searchQuery || categoryFilter !== "All" || typeFilter !== "All") && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setCategoryFilter("All");
                    setTypeFilter("All");
                  }}
                  className="text-[13px] font-semibold text-ink underline cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredEntries.map((item) => (
                <div
                  key={item.id}
                  className="os-row-sage px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        item.type === "income"
                          ? "bg-positive-bg text-positive"
                          : "bg-card text-ink"
                      }`}
                    >
                      {item.type === "income" ? <ArrowUpRight size={17} /> : <ArrowDownRight size={17} />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-ink truncate">{item.description}</div>
                      <div className="text-[12px] text-ink-secondary flex items-center gap-1.5 mt-0.5 truncate">
                        <span>{item.category}</span>
                        <span>·</span>
                        <Calendar size={11} />
                        <span className="tabular-nums">{item.date}</span>
                      </div>
                      {item.notes && (
                        <p className="text-[12px] text-ink-muted line-clamp-1 mt-0.5">{item.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-divider shrink-0">
                    <div className="text-left sm:text-right">
                      <span
                        className={`text-[15px] font-semibold tabular-nums block ${
                          item.type === "income" ? "text-positive" : "text-ink"
                        }`}
                      >
                        {item.type === "income" ? "+" : "-"}
                        {formatMoney(item.amount, primaryCurrency)}
                      </span>
                      {item.originalCurrency !== primaryCurrency && (
                        <span className="text-[11px] text-ink-muted tabular-nums block">
                          {formatMoney(item.originalAmount, item.originalCurrency)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEditClick(item)}
                        aria-label="Edit entry"
                        className="w-9 h-9 rounded-full bg-card flex items-center justify-center text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(item.id)}
                        aria-label="Delete entry"
                        className="w-9 h-9 rounded-full bg-card flex items-center justify-center text-ink-muted hover:text-negative transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
