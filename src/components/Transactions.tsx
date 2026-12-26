/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  subscribeCollection,
  subscribeLocalProfile,
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import { FinancialTransaction, UserProfile } from "../types";
import {
  getCategoriesForType,
  getAllCategories,
  saveCustomCategory,
} from "../utils/categories";
import {
  Plus,
  Trash2,
  Calendar,
  TrendingUp,
  TrendingDown,
  ListFilter,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Check,
} from "lucide-react";
import { useCurrency } from "../context/CurrencyContext";
import {
  convertAmount,
  formatMoney,
  validateCurrencyAmount,
  SUPPORTED_CURRENCIES,
} from "../utils/currency";

export default function Transactions() {
  const { rates, primaryCurrency, inputCurrency, setSystemCurrencies } = useCurrency();
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Form State
  const [amount, setAmount] = useState("");
  const [txCurrency, setTxCurrency] = useState(inputCurrency);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState("Food");
  const [addingCustom, setAddingCustom] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [warningMsg, setWarningMsg] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const activeCategories = getCategoriesForType(type, profile);
  const filterCategories = getAllCategories(profile);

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

  useEffect(() => {
    const unsubTx = subscribeCollection("transactions", setTransactions);
    const unsubProfile = subscribeLocalProfile(setProfile);
    return () => {
      unsubTx();
      unsubProfile();
    };
  }, []);

  useEffect(() => {
    const list = getCategoriesForType(type, profile);
    if (!list.includes(category) && list.length > 0) {
      setCategory(list[0]);
    }
  }, [type]);

  const handleSaveCustomCategory = () => {
    const saved = saveCustomCategory(type, customCategoryInput);
    if (!saved) return;
    setCategory(saved);
    setCustomCategoryInput("");
    setAddingCustom(false);
  };

  const getTxDisplayAmount = (t: FinancialTransaction) => {
    if (t.originalAmount !== undefined && t.originalCurrency) {
      return convertAmount(t.originalAmount, t.originalCurrency, primaryCurrency, rates);
    }
    return t.amount || 0;
  };

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + getTxDisplayAmount(t), 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + getTxDisplayAmount(t), 0);

  const netSavingsRate =
    totalIncome > 0
      ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpense) / totalIncome) * 100)))
      : 0;

  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = parseFloat(amount);
    if (!amount || isNaN(rawAmount) || rawAmount <= 0) return;

    const id = "tx_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
    const tags = tagsInput
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);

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
      createdAt: new Date().toISOString(),
    };

    saveCollectionItem("transactions", newTx);
    setAmount("");
    setNotes("");
    setTagsInput("");
    setDate(new Date().toISOString().split("T")[0]);
  };

  const handleDeleteTransaction = (txId: string) => {
    if (!window.confirm("Remove this transaction from your ledger?")) return;
    deleteCollectionItem("transactions", txId);
  };

  const filteredTransactions = transactions.filter((t) =>
    categoryFilter === "All" ? true : t.category === categoryFilter
  );

  return (
    <div id="ledger-tracker" className="space-y-6 text-ink pb-4">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            Finance Ledger
          </h1>
          <p className="text-[14px] text-ink-secondary mt-1">
            Track daily income, expenses, and savings rate in {primaryCurrency}.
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

      {/* 3-Card Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="os-card-sage p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[126px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between text-[13px] font-medium text-ink-secondary">
            <span>Total Income</span>
            <TrendingUp size={16} className="text-positive shrink-0" />
          </div>
          <div className="os-kpi text-[clamp(1.4rem,3.8vw,1.9rem)] text-ink mt-3 break-words">
            {formatMoney(totalIncome, primaryCurrency)}
          </div>
        </div>

        <div className="os-card-sage p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[126px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between text-[13px] font-medium text-ink-secondary">
            <span>Total Expenses</span>
            <TrendingDown size={16} className="text-negative shrink-0" />
          </div>
          <div className="os-kpi text-[clamp(1.4rem,3.8vw,1.9rem)] text-ink mt-3 break-words">
            {formatMoney(totalExpense, primaryCurrency)}
          </div>
        </div>

        <div className="os-card-white p-5 flex flex-col justify-between min-h-[118px] sm:min-h-[126px] min-w-0 overflow-hidden">
          <div className="flex items-center justify-between text-[13px] font-medium text-ink-secondary">
            <span>Savings Rate</span>
            <span className="text-[12px] tabular-nums">{primaryCurrency}</span>
          </div>
          <div className="space-y-2.5 mt-3">
            <div className="os-kpi text-[clamp(1.4rem,3.8vw,1.9rem)] text-ink leading-none">
              {netSavingsRate}%
            </div>
            <div className="w-full h-2 rounded-full bg-sage overflow-hidden">
              <div
                className="h-full bg-ink rounded-full transition-all duration-300"
                style={{ width: `${netSavingsRate}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Form + Transaction List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Add Transaction Pure White Card */}
        <section className="lg:col-span-5 os-card-white p-5 sm:p-6 lg:sticky lg:top-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
              New Entry
            </h2>
            <span className="text-[12px] text-ink-secondary">Reporting {primaryCurrency}</span>
          </div>

          <form onSubmit={handleCreateTransaction} className="space-y-4">
            {/* Expense / Income Segmented Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-sage-soft">
              <button
                type="button"
                onClick={() => {
                  setType("expense");
                  setCategory("Food");
                }}
                className={`py-2.5 px-3 rounded-[12px] text-[13px] font-medium cursor-pointer transition-all ${
                  type === "expense" ? "bg-card text-ink shadow-xs font-semibold" : "text-ink-secondary"
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => {
                  setType("income");
                  setCategory("Salary");
                }}
                className={`py-2.5 px-3 rounded-[12px] text-[13px] font-medium cursor-pointer transition-all ${
                  type === "income" ? "bg-card text-ink shadow-xs font-semibold" : "text-ink-secondary"
                }`}
              >
                Income
              </button>
            </div>

            {/* Amount & Currency */}
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-secondary block">Amount</label>
              <div className="flex flex-col min-[340px]:flex-row gap-2">
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="os-input flex-1 min-w-0 px-4 py-3 text-[15px] font-semibold tabular-nums"
                />
                <select
                  value={txCurrency}
                  onChange={(e) => setTxCurrency(e.target.value)}
                  className="os-input px-3 py-3 text-[13px] font-medium cursor-pointer min-[340px]:w-[92px] shrink-0"
                >
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.code}
                    </option>
                  ))}
                </select>
              </div>
              {parseFloat(amount) > 0 && txCurrency !== primaryCurrency && (
                <p className="text-[12px] text-positive tabular-nums pt-0.5">
                  ≈ {formatMoney(convertAmount(parseFloat(amount), txCurrency, primaryCurrency, rates), primaryCurrency)}
                </p>
              )}
              {warningMsg && (
                <div className="flex items-start gap-2 p-3 rounded-[14px] bg-warning-bg text-warning text-[12px]">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{warningMsg}</span>
                </div>
              )}
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-ink-secondary block">
                  Category
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAddingCustom((prev) => !prev);
                    setCustomCategoryInput("");
                  }}
                  className="text-[11px] font-semibold text-ink hover:underline cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus size={12} strokeWidth={2.5} />
                  <span>{addingCustom ? "Cancel" : "New custom"}</span>
                </button>
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="os-input w-full px-3.5 py-3 text-[14px] cursor-pointer"
              >
                {activeCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {addingCustom && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    maxLength={60}
                    value={customCategoryInput}
                    onChange={(e) => setCustomCategoryInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveCustomCategory();
                      }
                    }}
                    placeholder={`Add ${type} category...`}
                    className="os-input flex-1 min-w-0 px-3 py-2 text-[13px]"
                  />
                  <button
                    type="button"
                    disabled={!customCategoryInput.trim()}
                    onClick={handleSaveCustomCategory}
                    className="os-btn-primary px-3 py-2 text-[12px] font-semibold shrink-0 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <Check size={13} strokeWidth={2.5} />
                    <span>Save</span>
                  </button>
                </div>
              )}
            </div>

            {/* Date */}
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

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-secondary block">Notes</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add short details..."
                rows={2}
                className="os-input w-full px-3.5 py-2.5 text-[14px] resize-none"
              />
            </div>

            {/* Tags */}
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-ink-secondary block">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="food, lunch, client"
                className="os-input w-full px-3.5 py-2.5 text-[14px]"
              />
            </div>

            <button
              type="submit"
              className="os-btn-primary w-full py-3.5 px-5 text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              <Plus size={17} />
              <span>Save Entry</span>
            </button>
          </form>
        </section>

        {/* Transaction History Stacked List */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
              History · {filteredTransactions.length}
            </h2>
            <div className="flex items-center gap-2">
              <ListFilter size={15} className="text-ink-secondary" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="os-input px-3 py-2 text-[13px] font-medium cursor-pointer"
              >
                <option value="All">All Categories</option>
                {filterCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="os-card-sage-soft p-10 text-center space-y-2">
              <p className="text-[15px] font-medium text-ink">No transactions found</p>
              <p className="text-[13px] text-ink-secondary">
                Record your first income or expense using the form.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="os-row-sage px-4 py-3.5 sm:py-4 flex flex-col min-[460px]:flex-row min-[460px]:items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        tx.type === "income"
                          ? "bg-positive-bg text-positive"
                          : "bg-card text-ink"
                      }`}
                    >
                      {tx.type === "income" ? (
                        <ArrowUpRight size={17} />
                      ) : (
                        <ArrowDownRight size={17} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-ink truncate">
                        {tx.description || tx.category}
                      </div>
                      <div className="text-[12px] text-ink-secondary truncate flex items-center gap-1.5 mt-0.5">
                        <Calendar size={11} className="shrink-0" />
                        <span className="tabular-nums shrink-0">{tx.date}</span>
                        {tx.notes && (
                          <>
                            <span>·</span>
                            <span className="truncate">{tx.notes}</span>
                          </>
                        )}
                      </div>
                      {tx.tags && tx.tags.length > 0 && (
                        <div className="text-[11px] text-ink-muted mt-0.5 truncate">
                          {tx.tags.map((t) => `#${t}`).join(" · ")}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between min-[460px]:justify-end gap-2 shrink-0 pl-[52px] min-[460px]:pl-0">
                    <div className="text-left min-[460px]:text-right">
                      <div
                        className={`text-[14px] font-semibold tabular-nums ${
                          tx.type === "income" ? "text-positive" : "text-ink"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatMoney(getTxDisplayAmount(tx), primaryCurrency)}
                      </div>
                      {tx.originalCurrency &&
                        tx.originalCurrency !== primaryCurrency &&
                        tx.originalAmount !== undefined && (
                          <div className="text-[11px] text-ink-muted tabular-nums">
                            {formatMoney(tx.originalAmount, tx.originalCurrency)}
                          </div>
                        )}
                    </div>
                    <button
                      onClick={() => handleDeleteTransaction(tx.id)}
                      aria-label="Delete transaction"
                      className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-bg transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={15} />
                    </button>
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
