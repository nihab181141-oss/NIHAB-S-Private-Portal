/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from "react";
import {
  Heart,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  MapPin,
  Tag,
  Wallet,
  Trash2,
  Pencil,
  CheckCircle2,
  Search,
  X,
  RotateCcw,
} from "lucide-react";
import { ReserveEntry, UserProfile } from "../types";
import {
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import {
  DEFAULT_RESERVE_LOCATIONS,
  DEFAULT_RESERVE_SOURCES,
  getReserveCategories,
  isCustomReserveCategory,
  saveCustomReserveCategory,
  deleteCustomReserveCategory,
} from "../utils/reserveCategories";
import { useCurrency } from "../context/CurrencyContext";
import {
  SUPPORTED_CURRENCIES,
  convertAmount,
  formatMoney,
} from "../utils/currency";

interface AhanaReserveProps {
  entries: ReserveEntry[];
  profile: UserProfile | null;
}

export default function AhanaReserve({ entries, profile }: AhanaReserveProps) {
  const { primaryCurrency, inputCurrency, rates, setSystemCurrencies } = useCurrency();

  const formRef = useRef<HTMLDivElement | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<string>(
    ["BDT", "USD", "EUR"].includes(inputCurrency) ? inputCurrency : primaryCurrency
  );
  const [category, setCategory] = useState<string>("Future & Savings");
  const [location, setLocation] = useState<string>("Hand Cash");
  const [source, setSource] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [date, setDate] = useState<string>(() => new Date().toISOString().split("T")[0]);

  // Custom category inline creator
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  // Filters & inline states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [filterLocation, setFilterLocation] = useState<string>("ALL");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const getDisplayAmount = (entry: ReserveEntry) => {
    if (entry.originalAmount !== undefined && entry.originalCurrency) {
      return convertAmount(entry.originalAmount, entry.originalCurrency, primaryCurrency, rates);
    }
    return entry.amount || 0;
  };

  const savedCategories = useMemo(() => getReserveCategories(profile), [profile]);

  const allLocationSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    [...DEFAULT_RESERVE_LOCATIONS, ...entries.map((e) => e.location)].forEach((loc) => {
      const clean = (loc || "").trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    });
    return out;
  }, [entries]);

  const allSourceSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    [...DEFAULT_RESERVE_SOURCES, ...entries.map((e) => e.source || "")].forEach((src) => {
      const clean = src.trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    });
    return out;
  }, [entries]);

  // Live aggregated totals, category breakdown, and location breakdown
  const stats = useMemo(() => {
    let totalDeposited = 0;
    let totalWithdrawn = 0;
    const catMap = new Map<
      string,
      { name: string; net: number; deposited: number; count: number }
    >();
    const locMap = new Map<string, { name: string; net: number; count: number }>();

    // Seed saved categories so the user can always tap "+ Add" on any category
    savedCategories.forEach((cat) => {
      catMap.set(cat.toLowerCase(), { name: cat, net: 0, deposited: 0, count: 0 });
    });

    entries.forEach((entry) => {
      const val = getDisplayAmount(entry);
      const signed = entry.type === "deposit" ? val : -val;
      if (entry.type === "deposit") totalDeposited += val;
      else totalWithdrawn += val;

      const catClean = (entry.category || "Future & Savings").trim();
      const catKey = catClean.toLowerCase();
      const prevCat = catMap.get(catKey) || {
        name: catClean,
        net: 0,
        deposited: 0,
        count: 0,
      };
      prevCat.net += signed;
      if (entry.type === "deposit") prevCat.deposited += val;
      prevCat.count += 1;
      catMap.set(catKey, prevCat);

      const locClean = (entry.location || "Unspecified").trim();
      const locKey = locClean.toLowerCase();
      const prevLoc = locMap.get(locKey) || { name: locClean, net: 0, count: 0 };
      prevLoc.net += signed;
      prevLoc.count += 1;
      locMap.set(locKey, prevLoc);
    });

    const categoryBreakdown = Array.from(catMap.values()).sort((a, b) => {
      if (b.net !== a.net) return b.net - a.net;
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });

    const locationBreakdown = Array.from(locMap.values()).sort((a, b) => {
      if (b.net !== a.net) return b.net - a.net;
      return a.name.localeCompare(b.name);
    });

    return {
      balance: totalDeposited - totalWithdrawn,
      totalDeposited,
      totalWithdrawn,
      categoryBreakdown,
      locationBreakdown,
    };
  }, [entries, savedCategories, primaryCurrency, rates]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (
        filterCategory !== "ALL" &&
        (entry.category || "").toLowerCase() !== filterCategory.toLowerCase()
      ) {
        return false;
      }
      if (
        filterLocation !== "ALL" &&
        (entry.location || "").toLowerCase() !== filterLocation.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        const hay = `${entry.category} ${entry.location} ${entry.source || ""} ${entry.notes || ""} ${entry.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filterCategory, filterLocation, searchQuery]);

  const scrollToForm = (preset?: { type?: "deposit" | "withdraw"; category?: string; location?: string }) => {
    if (preset?.type) setType(preset.type);
    if (preset?.category) setCategory(preset.category);
    if (preset?.location) setLocation(preset.location);
    setFormError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 280);
  };

  const resetForm = () => {
    setEditingId(null);
    setType("deposit");
    setAmount("");
    setCurrency(["BDT", "USD", "EUR"].includes(inputCurrency) ? inputCurrency : primaryCurrency);
    setCategory(savedCategories[0] || "Future & Savings");
    setLocation("Hand Cash");
    setSource("");
    setNotes("");
    setDate(new Date().toISOString().split("T")[0]);
    setFormError(null);
  };

  const handleEdit = (entry: ReserveEntry) => {
    setEditingId(entry.id);
    setType(entry.type);
    setAmount(String(entry.originalAmount ?? entry.amount ?? ""));
    setCurrency(
      entry.originalCurrency && ["BDT", "USD", "EUR"].includes(entry.originalCurrency)
        ? entry.originalCurrency
        : primaryCurrency
    );
    setCategory(entry.category || "Future & Savings");
    setLocation(entry.location || "Hand Cash");
    setSource(entry.source || "");
    setNotes(entry.notes || "");
    setDate(entry.date || new Date().toISOString().split("T")[0]);
    setFormError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => amountInputRef.current?.focus(), 250);
  };

  const handleAddCustomCategory = () => {
    const saved = saveCustomReserveCategory(newCategoryName);
    if (!saved) return;
    setCategory(saved);
    setNewCategoryName("");
    setAddingCategory(false);
    showToast(`Category "${saved}" saved`);
  };

  const handleRemoveCustomCategory = (catName: string) => {
    deleteCustomReserveCategory(catName);
    if (category.toLowerCase() === catName.toLowerCase()) {
      setCategory(savedCategories.find((c) => c.toLowerCase() !== catName.toLowerCase()) || "Future & Savings");
    }
    showToast(`Category "${catName}" removed`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError("Please enter a valid positive amount.");
      return;
    }

    const cleanCategory = category.trim() || "Future & Savings";
    const cleanLocation = location.trim();
    if (!cleanLocation) {
      setFormError("Please write where this money is kept (e.g., Hand Cash, bKash, Bank).");
      return;
    }

    const safeCurrency = ["BDT", "USD", "EUR"].includes(currency) ? currency : primaryCurrency;
    const convertedAmount = convertAmount(parsedAmount, safeCurrency, primaryCurrency, rates);
    const existing = editingId ? entries.find((item) => item.id === editingId) : undefined;

    const record: ReserveEntry = {
      id: editingId || `ahana_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      amount: convertedAmount,
      originalAmount: parsedAmount,
      originalCurrency: safeCurrency,
      category: cleanCategory,
      location: cleanLocation,
      source: source.trim() || undefined,
      notes: notes.trim() || undefined,
      date: date || new Date().toISOString().split("T")[0],
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    saveCollectionItem("ahanaReserve", record);

    const wasEditing = Boolean(editingId);
    resetForm();
    showToast(
      wasEditing
        ? "Reserve entry updated"
        : `${type === "deposit" ? "Added" : "Withdrawn"} ${formatMoney(parsedAmount, safeCurrency)} (${cleanCategory})`
    );
  };

  const handleDelete = (id: string) => {
    deleteCollectionItem("ahanaReserve", id);
    setConfirmDeleteId(null);
    if (editingId === id) resetForm();
    showToast("Entry removed from reserve");
  };

  const hasFilters = filterCategory !== "ALL" || filterLocation !== "ALL" || searchQuery.trim().length > 0;
  const withdrawalWarning =
    type === "withdraw" &&
    !editingId &&
    parseFloat(amount) > 0 &&
    convertAmount(parseFloat(amount), currency, primaryCurrency, rates) > stats.balance;

  return (
    <div className="space-y-6 lg:space-y-7 text-ink pb-8">
      {/* Page Title & Live Toast */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
            <Heart size={14} strokeWidth={2.2} />
            <span>Dedicated Separate Reserve</span>
          </div>
          <h1 className="font-display text-[clamp(1.75rem,5vw,2.6rem)] font-bold leading-[1.08] tracking-[-0.03em] text-ink">
            Reserved for only Ahana
          </h1>
          <p className="text-[14px] text-ink-secondary max-w-2xl">
            Keep cash aside separately from any source, organize it by purpose category, and always know exactly where the money is kept.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-positive bg-positive-bg px-3.5 py-2 rounded-2xl">
          <CheckCircle2 size={14} />
          <span>{toast}</span>
        </div>
      )}

      {/* Hero Summary Card */}
      <section className="os-card-sage p-5 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3 min-w-0">
            <div className="flex items-center gap-2 text-[13.5px] font-medium text-ink-secondary">
              <Wallet size={16} />
              <span>Total Reserve Balance</span>
            </div>
            <div className="os-kpi text-[clamp(2rem,6vw,3.1rem)] text-ink leading-none break-words">
              {formatMoney(stats.balance, primaryCurrency)}
            </div>
            <p className="text-[13px] text-ink-secondary">
              Tracked separately from your main Net Worth balance · {entries.length}{" "}
              {entries.length === 1 ? "record" : "records"}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => scrollToForm({ type: "deposit" })}
                className="os-btn-primary px-4 py-2.5 text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowDownLeft size={16} />
                <span>Add Cash to Reserve</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToForm({ type: "withdraw" })}
                className="px-4 py-2.5 rounded-[16px] bg-card hover:bg-sage-soft text-ink text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowUpRight size={16} />
                <span>Withdraw</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-card/85 rounded-[20px] p-4 space-y-1.5 min-w-0">
              <div className="text-[11.5px] font-medium text-ink-secondary">Total Added</div>
              <div className="os-kpi text-[clamp(1.05rem,2.6vw,1.35rem)] text-positive break-words">
                {formatMoney(stats.totalDeposited, primaryCurrency)}
              </div>
            </div>
            <div className="bg-card/85 rounded-[20px] p-4 space-y-1.5 min-w-0">
              <div className="text-[11.5px] font-medium text-ink-secondary">Total Withdrawn</div>
              <div className="os-kpi text-[clamp(1.05rem,2.6vw,1.35rem)] text-ink break-words">
                {formatMoney(stats.totalWithdrawn, primaryCurrency)}
              </div>
            </div>
            <div className="bg-card/85 rounded-[20px] p-4 space-y-1.5 min-w-0 col-span-2 sm:col-span-1">
              <div className="text-[11.5px] font-medium text-ink-secondary">Locations</div>
              <div className="os-kpi text-[clamp(1.05rem,2.6vw,1.35rem)] text-ink">
                {stats.locationBreakdown.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Breakdown (left) + Add/Edit Entry Form (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT COLUMN: Category Breakdown + Where Money Is Kept */}
        <div className="lg:col-span-7 space-y-5">
          {/* Purpose / Category Breakdown */}
          <section className="os-card-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag size={17} strokeWidth={2.2} className="text-ink" />
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                  Categories & Purposes
                </h2>
              </div>
              <span className="text-[12px] text-ink-secondary">
                Tap + Add to deposit into a category
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {stats.categoryBreakdown.map((item) => {
                const isActiveFilter =
                  filterCategory !== "ALL" &&
                  filterCategory.toLowerCase() === item.name.toLowerCase();
                return (
                  <div
                    key={item.name}
                    className={`rounded-[20px] p-4 transition-all border ${
                      isActiveFilter
                        ? "bg-sage border-ink/25"
                        : "bg-sage-soft border-transparent hover:bg-sage"
                    } flex flex-col justify-between gap-3`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setFilterCategory(isActiveFilter ? "ALL" : item.name)
                      }
                      className="text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-ink truncate">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-ink-secondary tabular-nums shrink-0">
                          {item.count} {item.count === 1 ? "entry" : "entries"}
                        </span>
                      </div>
                      <div className="os-kpi text-[1.25rem] text-ink mt-1.5 break-words">
                        {formatMoney(item.net, primaryCurrency)}
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-divider/70">
                      <span className="text-[11px] text-ink-secondary truncate">
                        Added {formatMoney(item.deposited, primaryCurrency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          scrollToForm({ type: "deposit", category: item.name })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[10px] bg-card hover:bg-nav hover:text-white text-ink text-[11.5px] font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        <Plus size={12} strokeWidth={2.5} />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Location Breakdown — Where the money is currently kept */}
          <section className="os-card-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin size={17} strokeWidth={2.2} className="text-ink" />
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                  Where the Money Is Kept
                </h2>
              </div>
              {filterLocation !== "ALL" && (
                <button
                  type="button"
                  onClick={() => setFilterLocation("ALL")}
                  className="text-[12px] font-medium text-ink-secondary hover:text-ink cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>

            {stats.locationBreakdown.length === 0 ? (
              <div className="rounded-[20px] bg-sage-soft p-5 text-[13px] text-ink-secondary">
                No money stored yet. When you add cash to Ahana&apos;s reserve, write where you kept it (for example: Hand Cash, City Bank FDR, bKash, or Home Locker).
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stats.locationBreakdown.map((loc) => {
                  const isActive =
                    filterLocation !== "ALL" &&
                    filterLocation.toLowerCase() === loc.name.toLowerCase();
                  return (
                    <button
                      key={loc.name}
                      type="button"
                      onClick={() =>
                        setFilterLocation(isActive ? "ALL" : loc.name)
                      }
                      className={`text-left rounded-[18px] px-4 py-3.5 transition-all border cursor-pointer flex items-center justify-between gap-3 ${
                        isActive
                          ? "bg-nav text-white border-nav"
                          : "bg-sage-soft text-ink border-transparent hover:bg-sage"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold truncate">
                          {loc.name}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 tabular-nums ${
                            isActive ? "text-white/70" : "text-ink-secondary"
                          }`}
                        >
                          {loc.count} {loc.count === 1 ? "entry" : "entries"}
                        </div>
                      </div>
                      <div className="os-kpi text-[1.1rem] shrink-0">
                        {formatMoney(loc.net, primaryCurrency)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Add / Edit Entry Form */}
        <div ref={formRef} className="lg:col-span-5 lg:sticky lg:top-6">
          <form
            onSubmit={handleSubmit}
            className="os-card-white p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                {editingId ? "Edit Reserve Entry" : "Record Reserve Entry"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Cancel edit</span>
                </button>
              )}
            </div>

            {/* Deposit / Withdraw toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[16px] bg-sage-soft">
              <button
                type="button"
                onClick={() => setType("deposit")}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-[12px] text-[13px] font-semibold transition-all cursor-pointer ${
                  type === "deposit"
                    ? "bg-nav text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                <ArrowDownLeft size={15} />
                <span>Add Cash</span>
              </button>
              <button
                type="button"
                onClick={() => setType("withdraw")}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-[12px] text-[13px] font-semibold transition-all cursor-pointer ${
                  type === "withdraw"
                    ? "bg-nav text-white shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                <ArrowUpRight size={15} />
                <span>Withdraw</span>
              </button>
            </div>

            {/* Amount + Currency */}
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-8">
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                  Amount
                </label>
                <input
                  ref={amountInputRef}
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="os-input w-full px-3.5 py-2.5 text-[15px] font-semibold tabular-nums"
                  required
                />
              </div>
              <div className="col-span-4">
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="os-input w-full px-2.5 py-2.5 text-[13.5px] font-semibold cursor-pointer"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {withdrawalWarning && (
              <p className="text-[12px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-[12px]">
                This withdrawal exceeds the current total reserve balance ({formatMoney(stats.balance, primaryCurrency)}).
              </p>
            )}

            {/* Date */}
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="os-input w-full px-3.5 py-2.5 text-[13.5px]"
                required
              />
            </div>

            {/* Category / Purpose Selector + Custom Creator */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[12px] font-medium text-ink-secondary">
                  Purpose / Category
                </label>
                <button
                  type="button"
                  onClick={() => setAddingCategory((v) => !v)}
                  className="text-[11.5px] font-semibold text-ink hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>{addingCategory ? "Close" : "New category"}</span>
                </button>
              </div>

              {addingCategory && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomCategory();
                      }
                    }}
                    placeholder="e.g., Gold, Birthday, School Fee"
                    maxLength={60}
                    className="os-input flex-1 px-3 py-2 text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomCategory}
                    className="os-btn-primary px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {savedCategories.map((cat) => {
                  const selected = category.toLowerCase() === cat.toLowerCase();
                  const custom = isCustomReserveCategory(cat, profile);
                  return (
                    <div
                      key={cat}
                      className={`inline-flex items-center rounded-[12px] text-[12px] font-medium transition-colors ${
                        selected
                          ? "bg-nav text-white"
                          : "bg-sage-soft text-ink hover:bg-sage"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCategory(cat)}
                        className="px-2.5 py-1.5 cursor-pointer"
                      >
                        {cat}
                      </button>
                      {custom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomCategory(cat)}
                          aria-label={`Delete custom category ${cat}`}
                          className={`pr-2 pl-0.5 py-1.5 cursor-pointer opacity-70 hover:opacity-100`}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Where is the money kept? (Location) */}
            <div className="space-y-2">
              <label className="block text-[12px] font-medium text-ink-secondary">
                Where is this money kept?
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Hand Cash, City Bank FDR, bKash, Locker"
                maxLength={120}
                className="os-input w-full px-3.5 py-2.5 text-[13.5px]"
                required
              />
              <div className="flex flex-wrap gap-1.5">
                {allLocationSuggestions.slice(0, 8).map((loc) => {
                  const active = location.trim().toLowerCase() === loc.toLowerCase();
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setLocation(loc)}
                      className={`px-2.5 py-1 rounded-[10px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-nav text-white"
                          : "bg-sage-soft text-ink-secondary hover:bg-sage hover:text-ink"
                      }`}
                    >
                      {loc}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Source (Where cash came from) */}
            <div className="space-y-2">
              <label className="block text-[12px] font-medium text-ink-secondary">
                {type === "deposit" ? "From where? (Optional)" : "Used for / Sent to (Optional)"}
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder={
                  type === "deposit"
                    ? "e.g., Personal Cash, Business Profit, Gift"
                    : "e.g., Purchased gift, Hospital bill"
                }
                maxLength={120}
                className="os-input w-full px-3.5 py-2.5 text-[13.5px]"
              />
              {type === "deposit" && (
                <div className="flex flex-wrap gap-1.5">
                  {allSourceSuggestions.slice(0, 6).map((src) => {
                    const active = source.trim().toLowerCase() === src.toLowerCase();
                    return (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setSource(src)}
                        className={`px-2.5 py-1 rounded-[10px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                          active
                            ? "bg-nav text-white"
                            : "bg-sage-soft text-ink-secondary hover:bg-sage hover:text-ink"
                        }`}
                      >
                        {src}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Note / Reason (Optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Write any extra details for future reference..."
                rows={2}
                maxLength={2000}
                className="os-input w-full px-3.5 py-2.5 text-[13.5px] resize-none"
              />
            </div>

            {formError && (
              <p className="text-[12.5px] font-medium text-negative bg-negative-bg px-3 py-2 rounded-[12px]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="os-btn-primary w-full py-3 text-[14px] font-semibold cursor-pointer"
            >
              {editingId
                ? "Update Reserve Entry"
                : type === "deposit"
                ? `Save to ${category}`
                : `Withdraw from ${category}`}
            </button>
          </form>
        </div>
      </div>

      {/* Filterable Reserve History */}
      <section className="os-card-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
            Reserve History ({filteredEntries.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[170px] sm:flex-initial">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search note, place..."
                className="os-input w-full sm:w-[190px] pl-8 pr-3 py-2 text-[12.5px]"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="os-input px-3 py-2 text-[12.5px] cursor-pointer"
              aria-label="Filter by category"
            >
              <option value="ALL">All categories</option>
              {stats.categoryBreakdown.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="os-input px-3 py-2 text-[12.5px] cursor-pointer"
              aria-label="Filter by location"
            >
              <option value="ALL">All locations</option>
              {stats.locationBreakdown.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilterCategory("ALL");
                  setFilterLocation("ALL");
                  setSearchQuery("");
                }}
                className="px-3 py-2 rounded-[12px] bg-sage-soft hover:bg-sage text-[12px] font-medium text-ink cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="rounded-[20px] bg-sage-soft p-8 text-center space-y-2">
            <p className="text-[14px] font-semibold text-ink">
              {entries.length === 0
                ? "No entries in Reserved for only Ahana yet"
                : "No entries match your filters"}
            </p>
            <p className="text-[13px] text-ink-secondary">
              {entries.length === 0
                ? "Start by adding cash from any source with a category and location."
                : "Try clearing the category, location, or search filters."}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredEntries.map((entry) => {
              const displayAmt = getDisplayAmount(entry);
              const showOrig =
                entry.originalCurrency &&
                entry.originalAmount !== undefined &&
                entry.originalCurrency !== primaryCurrency;
              const isDeposit = entry.type === "deposit";

              return (
                <div
                  key={entry.id}
                  className="os-row-sage px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isDeposit
                          ? "bg-positive-bg text-positive"
                          : "bg-card text-ink"
                      }`}
                    >
                      {isDeposit ? (
                        <ArrowDownLeft size={16} />
                      ) : (
                        <ArrowUpRight size={16} />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-[14px] font-semibold text-ink">
                          {entry.category}
                        </span>
                        <span className="text-[11.5px] text-ink-secondary">
                          · Kept in <strong className="font-semibold text-ink">{entry.location}</strong>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-secondary">
                        <span className="tabular-nums">{entry.date}</span>
                        {entry.source && (
                          <span>
                            {isDeposit ? "From:" : "For:"} {entry.source}
                          </span>
                        )}
                      </div>
                      {entry.notes && (
                        <p className="text-[12.5px] text-ink-secondary leading-snug break-words">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                    <div className="text-left sm:text-right">
                      <div
                        className={`text-[14.5px] font-bold tabular-nums ${
                          isDeposit ? "text-positive" : "text-ink"
                        }`}
                      >
                        {isDeposit ? "+" : "-"}
                        {formatMoney(displayAmt, primaryCurrency)}
                      </div>
                      {showOrig && (
                        <div className="text-[11px] text-ink-muted tabular-nums">
                          {formatMoney(entry.originalAmount!, entry.originalCurrency!)}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEdit(entry)}
                        aria-label="Edit entry"
                        title="Edit entry"
                        className="w-8 h-8 rounded-full bg-card hover:bg-sage text-ink flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Pencil size={13} />
                      </button>

                      {confirmDeleteId === entry.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(entry.id)}
                            className="px-2 py-1 rounded-[10px] bg-negative text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="w-7 h-7 rounded-full bg-card text-ink flex items-center justify-center cursor-pointer"
                            aria-label="Cancel delete"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          aria-label="Delete entry"
                          title="Delete entry"
                          className="w-8 h-8 rounded-full bg-card hover:bg-negative-bg hover:text-negative text-ink-secondary flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
