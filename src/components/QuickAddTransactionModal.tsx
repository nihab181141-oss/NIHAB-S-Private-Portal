/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, ArrowDownLeft, ArrowUpRight, AlertTriangle, Plus, Check } from "lucide-react";
import { FinancialTransaction, UserProfile } from "../types";
import { saveCollectionItem, subscribeLocalProfile } from "../services/localStore";
import {
  getCategoriesForType,
  isCustomCategory,
  saveCustomCategory,
  deleteCustomCategory,
} from "../utils/categories";
import { useCurrency } from "../context/CurrencyContext";
import {
  SUPPORTED_CURRENCIES,
  convertAmount,
  formatMoney,
  getCurrency,
  validateCurrencyAmount,
} from "../utils/currency";

interface QuickAddTransactionModalProps {
  isOpen: boolean;
  initialType?: "income" | "expense";
  onClose: () => void;
  onSaved?: (tx: FinancialTransaction) => void;
}

export default function QuickAddTransactionModal({
  isOpen,
  initialType = "expense",
  onClose,
  onSaved,
}: QuickAddTransactionModalProps) {
  const { rates, primaryCurrency, inputCurrency } = useCurrency();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [type, setType] = useState<"income" | "expense">(initialType);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(inputCurrency);
  const [category, setCategory] = useState("");
  const [addingCustom, setAddingCustom] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const amountInputRef = useRef<HTMLInputElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeLocalProfile(setProfile);
    return () => unsub();
  }, []);

  const categories = getCategoriesForType(type, profile);

  useEffect(() => {
    if (isOpen) {
      setType(initialType);
      setCurrency(inputCurrency);
      const list = getCategoriesForType(initialType, profile);
      setCategory(list[0] || "Miscellany");
      setAddingCustom(false);
      setCustomInput("");
      setDate(new Date().toISOString().split("T")[0]);
      setAmount("");
      setNotes("");
      setError("");
      setTimeout(() => amountInputRef.current?.focus(), 60);
    }
  }, [isOpen, initialType, inputCurrency]);

  useEffect(() => {
    if (addingCustom) {
      setTimeout(() => customInputRef.current?.focus(), 40);
    }
  }, [addingCustom]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  const switchType = (next: "income" | "expense") => {
    setType(next);
    setAddingCustom(false);
    setCustomInput("");
    const list = getCategoriesForType(next, profile);
    if (!list.includes(category)) {
      setCategory(list[0] || "Miscellany");
    }
  };

  const commitCustomCategory = () => {
    const saved = saveCustomCategory(type, customInput);
    if (!saved) return "";
    setCategory(saved);
    setCustomInput("");
    setAddingCustom(false);
    return saved;
  };

  const handleRemoveCustom = (cat: string) => {
    deleteCustomCategory(type, cat);
    if (category === cat) {
      const remaining = getCategoriesForType(type, profile).filter((c) => c !== cat);
      setCategory(remaining[0] || "Miscellany");
    }
  };

  const parsedAmount = parseFloat(amount);
  const warning =
    !isNaN(parsedAmount) && parsedAmount > 0
      ? validateCurrencyAmount(parsedAmount, currency).warning
      : undefined;
  const convertedPreview =
    !isNaN(parsedAmount) && parsedAmount > 0 && currency !== primaryCurrency
      ? convertAmount(parsedAmount, currency, primaryCurrency, rates)
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter an amount greater than 0.");
      return;
    }

    // If user typed a custom category without clicking Add first, save it automatically
    let chosenCategory = category;
    if (customInput.trim()) {
      const saved = commitCustomCategory();
      if (saved) chosenCategory = saved;
    }
    if (!chosenCategory) {
      chosenCategory = categories[0] || "Miscellany";
    }

    const id = "tx_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
    const convertedAmount = convertAmount(parsedAmount, currency, primaryCurrency, rates);

    const newTx: FinancialTransaction = {
      id,
      type,
      amount: convertedAmount,
      originalAmount: parsedAmount,
      originalCurrency: currency,
      category: chosenCategory,
      tags: ["quick-add"],
      notes: notes.trim(),
      description: notes.trim() || chosenCategory,
      date,
      createdAt: new Date().toISOString(),
    };

    saveCollectionItem("transactions", newTx);
    onSaved?.(newTx);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick add transaction"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
          />

          {/* Modal Sheet */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-[460px] bg-card rounded-t-[30px] sm:rounded-[30px] p-5 sm:p-6 shadow-[var(--shadow-dock)] max-h-[92vh] overflow-y-auto custom-scrollbar"
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-track/70 mx-auto mb-4" />

            {/* Header */}
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-[20px] font-semibold tracking-tight text-ink">
                  Quick Entry
                </h2>
                <p className="text-[12px] text-ink-secondary">
                  Record daily income or expense
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-sage-soft hover:bg-sage text-ink flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-left">
              {/* Income / Expense Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[18px] bg-sage-soft">
                <button
                  type="button"
                  onClick={() => switchType("expense")}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-[14px] text-[13px] font-semibold transition-all cursor-pointer ${
                    type === "expense"
                      ? "bg-nav text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  <ArrowUpRight size={15} />
                  <span>Expense</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchType("income")}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-[14px] text-[13px] font-semibold transition-all cursor-pointer ${
                    type === "income"
                      ? "bg-nav text-white shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  <ArrowDownLeft size={15} />
                  <span>Income</span>
                </button>
              </div>

              {/* Amount + BDT / USD / EUR Pill Switcher */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-ink-secondary">Amount</label>
                  <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[12px] bg-sage-soft">
                    {SUPPORTED_CURRENCIES.map((cur) => (
                      <button
                        key={cur.code}
                        type="button"
                        onClick={() => setCurrency(cur.code)}
                        className={`px-2.5 py-1 rounded-[9px] text-[11px] font-semibold transition-all cursor-pointer ${
                          currency === cur.code
                            ? "bg-card text-ink shadow-xs"
                            : "text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {cur.code}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative flex items-center">
                  <span className="absolute left-4 text-[22px] font-semibold text-ink-secondary select-none">
                    {getCurrency(currency).symbol}
                  </span>
                  <input
                    ref={amountInputRef}
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    required
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="0.00"
                    className="os-input w-full py-3.5 pl-11 pr-4 text-[26px] font-semibold tracking-tight tabular-nums"
                  />
                </div>

                {convertedPreview !== null && (
                  <p className="text-[12px] text-ink-secondary text-right tabular-nums">
                    ≈ {formatMoney(convertedPreview, primaryCurrency)} in {primaryCurrency}
                  </p>
                )}

                {warning && (
                  <div className="flex items-start gap-2 bg-warning-bg text-warning text-[12px] font-medium px-3 py-2 rounded-xl">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    <span>{warning}</span>
                  </div>
                )}

                {error && (
                  <p className="text-[12px] font-medium text-negative">{error}</p>
                )}
              </div>

              {/* Category Chips + Persistent Custom Category Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-ink-secondary block">
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCustom((prev) => !prev);
                      setCustomInput("");
                    }}
                    className="text-[11px] font-semibold text-ink hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <Plus size={12} strokeWidth={2.5} />
                    <span>{addingCustom ? "Cancel" : "Add custom"}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = category === cat;
                    const custom = isCustomCategory(type, cat, profile);
                    return (
                      <div
                        key={cat}
                        className={`inline-flex items-center rounded-xl text-[12px] font-medium transition-colors overflow-hidden ${
                          active
                            ? "bg-ink text-card"
                            : "bg-sage-soft text-ink-secondary hover:bg-sage hover:text-ink"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setCategory(cat)}
                          className="px-3 py-1.5 cursor-pointer"
                        >
                          {cat}
                        </button>
                        {custom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCustom(cat);
                            }}
                            aria-label={`Remove custom category ${cat}`}
                            title="Remove custom category"
                            className={`pr-2 py-1.5 pl-0.5 cursor-pointer transition-opacity opacity-70 hover:opacity-100 ${
                              active ? "text-card" : "text-ink-secondary hover:text-negative"
                            }`}
                          >
                            <X size={11} strokeWidth={2.5} />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {!addingCustom && (
                    <button
                      type="button"
                      onClick={() => setAddingCustom(true)}
                      className="px-3 py-1.5 rounded-xl text-[12px] font-semibold bg-card border border-dashed border-track text-ink hover:bg-sage-soft inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Plus size={12} strokeWidth={2.5} />
                      <span>Custom</span>
                    </button>
                  )}
                </div>

                {addingCustom && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      ref={customInputRef}
                      type="text"
                      maxLength={60}
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitCustomCategory();
                        }
                      }}
                      placeholder={`New ${type} category (e.g. ${
                        type === "income" ? "Agency Retainer" : "Facebook Ads"
                      })`}
                      className="os-input flex-1 min-w-0 py-2 px-3 text-[13px]"
                    />
                    <button
                      type="button"
                      disabled={!customInput.trim()}
                      onClick={commitCustomCategory}
                      className="os-btn-primary px-3.5 py-2 text-[12px] font-semibold shrink-0 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      <Check size={13} strokeWidth={2.5} />
                      <span>Save</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Date & Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-secondary block">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="os-input w-full py-2.5 px-3 text-sm font-medium tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ink-secondary block">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={type === "income" ? "e.g. Client payment" : "e.g. Lunch"}
                    className="os-input w-full py-2.5 px-3 text-sm"
                  />
                </div>
              </div>

              {/* Submit */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 rounded-[16px] bg-sage-soft hover:bg-sage text-ink text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="os-btn-primary flex-1 py-3 px-4 text-sm font-semibold cursor-pointer"
                >
                  Save {type === "income" ? "Income" : "Expense"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
