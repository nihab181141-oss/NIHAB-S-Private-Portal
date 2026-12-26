/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  PiggyBank,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  CheckCircle2,
  MapPin,
  Search,
  X,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { CustomReserve, CustomReserveEntry } from "../types";
import {
  saveCollectionItem,
  deleteCollectionItem,
} from "../services/localStore";
import { useCurrency } from "../context/CurrencyContext";
import {
  SUPPORTED_CURRENCIES,
  convertAmount,
  formatMoney,
} from "../utils/currency";

interface ReservesProps {
  reserves: CustomReserve[];
  entries: CustomReserveEntry[];
}

const LOCATION_SUGGESTIONS = [
  "Hand Cash",
  "Bank Account",
  "bKash",
  "Nagad",
  "FDR / Savings",
];

const SOURCE_SUGGESTIONS = [
  "Personal Cash",
  "Bank Account",
  "Mobile Banking",
  "Business Profit",
  "Salary",
];

export default function Reserves({ reserves, entries }: ReservesProps) {
  const { primaryCurrency, inputCurrency, rates, setSystemCurrencies } = useCurrency();

  const defaultCur = ["BDT", "USD", "EUR"].includes(inputCurrency)
    ? inputCurrency
    : primaryCurrency;

  // Selected reserve for viewing/adding money
  const [selectedReserveId, setSelectedReserveId] = useState<string>("");

  // Create / edit reserve modal-like inline panel
  const [showReserveForm, setShowReserveForm] = useState(false);
  const [editingReserveId, setEditingReserveId] = useState<string | null>(null);
  const [reserveName, setReserveName] = useState("");
  const [reservePurpose, setReservePurpose] = useState("");
  const [reserveTarget, setReserveTarget] = useState("");
  const [reserveTargetCurrency, setReserveTargetCurrency] = useState<string>(defaultCur);
  const [reserveFormError, setReserveFormError] = useState<string | null>(null);
  const [confirmDeleteReserveId, setConfirmDeleteReserveId] = useState<string | null>(null);

  // Add / edit entry form
  const entryFormRef = useRef<HTMLDivElement | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const reserveNameInputRef = useRef<HTMLInputElement | null>(null);

  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryType, setEntryType] = useState<"deposit" | "withdraw">("deposit");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryCurrency, setEntryCurrency] = useState<string>(defaultCur);
  const [entryLocation, setEntryLocation] = useState("");
  const [entrySource, setEntrySource] = useState("");
  const [entryNotes, setEntryNotes] = useState("");
  const [entryDate, setEntryDate] = useState<string>(
    () => new Date().toISOString().split("T")[0]
  );
  const [entryFormError, setEntryFormError] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  // History filter
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Keep selected reserve synced when reserves list loads or changes
  useEffect(() => {
    if (reserves.length === 0) {
      setSelectedReserveId("");
      return;
    }
    const stillExists = reserves.some((r) => r.id === selectedReserveId);
    if (!stillExists) {
      setSelectedReserveId(reserves[0].id);
    }
  }, [reserves, selectedReserveId]);

  const getDisplayAmount = (entry: CustomReserveEntry) => {
    if (entry.originalAmount !== undefined && entry.originalCurrency) {
      return convertAmount(entry.originalAmount, entry.originalCurrency, primaryCurrency, rates);
    }
    return entry.amount || 0;
  };

  const getReserveTargetDisplay = (reserve: CustomReserve) => {
    if (!reserve.targetAmount || reserve.targetAmount <= 0) return 0;
    const cur = reserve.targetCurrency || primaryCurrency;
    return convertAmount(reserve.targetAmount, cur, primaryCurrency, rates);
  };

  // Per-reserve & global stats
  const { reserveStatsMap, totalBalance, totalDeposited, totalWithdrawn } = useMemo(() => {
    const map = new Map<
      string,
      { balance: number; deposited: number; withdrawn: number; count: number }
    >();
    reserves.forEach((r) => {
      map.set(r.id, { balance: 0, deposited: 0, withdrawn: 0, count: 0 });
    });

    let totalDep = 0;
    let totalWit = 0;

    entries.forEach((entry) => {
      const val = getDisplayAmount(entry);
      const signed = entry.type === "deposit" ? val : -val;
      if (entry.type === "deposit") totalDep += val;
      else totalWit += val;

      const prev = map.get(entry.reserveId);
      if (prev) {
        prev.balance += signed;
        if (entry.type === "deposit") prev.deposited += val;
        else prev.withdrawn += val;
        prev.count += 1;
      }
    });

    return {
      reserveStatsMap: map,
      totalBalance: totalDep - totalWit,
      totalDeposited: totalDep,
      totalWithdrawn: totalWit,
    };
  }, [reserves, entries, primaryCurrency, rates]);

  const selectedReserve = useMemo(
    () => reserves.find((r) => r.id === selectedReserveId) || reserves[0] || null,
    [reserves, selectedReserveId]
  );

  const selectedReserveEntries = useMemo(() => {
    if (!selectedReserve) return [];
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (entry.reserveId !== selectedReserve.id) return false;
      if (!q) return true;
      const hay = `${entry.location || ""} ${entry.source || ""} ${entry.notes || ""} ${entry.date}`.toLowerCase();
      return hay.includes(q);
    });
  }, [entries, selectedReserve, searchQuery]);

  const selectedReserveLocations = useMemo(() => {
    if (!selectedReserve) return [];
    const locMap = new Map<string, { name: string; net: number }>();
    entries
      .filter((e) => e.reserveId === selectedReserve.id && (e.location || "").trim())
      .forEach((entry) => {
        const clean = entry.location!.trim();
        const key = clean.toLowerCase();
        const val = getDisplayAmount(entry);
        const signed = entry.type === "deposit" ? val : -val;
        const prev = locMap.get(key) || { name: clean, net: 0 };
        prev.net += signed;
        locMap.set(key, prev);
      });
    return Array.from(locMap.values()).sort((a, b) => b.net - a.net);
  }, [entries, selectedReserve, primaryCurrency, rates]);

  const locationSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    [...LOCATION_SUGGESTIONS, ...entries.map((e) => e.location || "")].forEach((loc) => {
      const clean = loc.trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    });
    return out;
  }, [entries]);

  // Reserve create/edit handlers
  const openCreateReserve = () => {
    setEditingReserveId(null);
    setReserveName("");
    setReservePurpose("");
    setReserveTarget("");
    setReserveTargetCurrency(defaultCur);
    setReserveFormError(null);
    setShowReserveForm(true);
    setTimeout(() => reserveNameInputRef.current?.focus(), 100);
  };

  const openEditReserve = (reserve: CustomReserve) => {
    setEditingReserveId(reserve.id);
    setReserveName(reserve.name);
    setReservePurpose(reserve.purpose || "");
    setReserveTarget(reserve.targetAmount ? String(reserve.targetAmount) : "");
    setReserveTargetCurrency(
      reserve.targetCurrency && ["BDT", "USD", "EUR"].includes(reserve.targetCurrency)
        ? reserve.targetCurrency
        : defaultCur
    );
    setReserveFormError(null);
    setShowReserveForm(true);
    setTimeout(() => reserveNameInputRef.current?.focus(), 100);
  };

  const closeReserveForm = () => {
    setShowReserveForm(false);
    setEditingReserveId(null);
    setReserveFormError(null);
  };

  const handleSaveReserve = (e: React.FormEvent) => {
    e.preventDefault();
    setReserveFormError(null);

    const cleanName = reserveName.trim();
    if (!cleanName) {
      setReserveFormError("Please enter a name for your reserve.");
      return;
    }

    const parsedTarget = reserveTarget.trim() ? parseFloat(reserveTarget) : undefined;
    if (
      parsedTarget !== undefined &&
      (!Number.isFinite(parsedTarget) || parsedTarget <= 0)
    ) {
      setReserveFormError("Target amount must be a positive number or left empty.");
      return;
    }

    const existing = editingReserveId
      ? reserves.find((r) => r.id === editingReserveId)
      : undefined;
    const now = new Date().toISOString();
    const record: CustomReserve = {
      id: editingReserveId || `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName.slice(0, 100),
      purpose: reservePurpose.trim() || undefined,
      targetAmount: parsedTarget,
      targetCurrency: parsedTarget
        ? ["BDT", "USD", "EUR"].includes(reserveTargetCurrency)
          ? reserveTargetCurrency
          : primaryCurrency
        : undefined,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    saveCollectionItem("reserves", record);
    setSelectedReserveId(record.id);
    closeReserveForm();
    showToast(
      editingReserveId
        ? `Reserve "${record.name}" updated`
        : `Reserve "${record.name}" created`
    );
  };

  const handleDeleteReserve = (reserveId: string) => {
    // Remove all entries belonging to this reserve cleanly
    entries
      .filter((entry) => entry.reserveId === reserveId)
      .forEach((entry) => {
        deleteCollectionItem("reserveEntries", entry.id);
      });
    deleteCollectionItem("reserves", reserveId);
    setConfirmDeleteReserveId(null);
    if (editingEntryId) {
      const entry = entries.find((e) => e.id === editingEntryId);
      if (entry?.reserveId === reserveId) resetEntryForm();
    }
    showToast("Reserve deleted");
  };

  // Entry create/edit handlers
  const resetEntryForm = () => {
    setEditingEntryId(null);
    setEntryType("deposit");
    setEntryAmount("");
    setEntryCurrency(defaultCur);
    setEntryLocation("");
    setEntrySource("");
    setEntryNotes("");
    setEntryDate(new Date().toISOString().split("T")[0]);
    setEntryFormError(null);
  };

  const focusEntryForm = (reserveId: string, type: "deposit" | "withdraw" = "deposit") => {
    setSelectedReserveId(reserveId);
    setEditingEntryId(null);
    setEntryType(type);
    setEntryFormError(null);
    setTimeout(() => {
      entryFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => amountInputRef.current?.focus(), 250);
    }, 60);
  };

  const handleEditEntry = (entry: CustomReserveEntry) => {
    setSelectedReserveId(entry.reserveId);
    setEditingEntryId(entry.id);
    setEntryType(entry.type);
    setEntryAmount(String(entry.originalAmount ?? entry.amount ?? ""));
    setEntryCurrency(
      entry.originalCurrency && ["BDT", "USD", "EUR"].includes(entry.originalCurrency)
        ? entry.originalCurrency
        : primaryCurrency
    );
    setEntryLocation(entry.location || "");
    setEntrySource(entry.source || "");
    setEntryNotes(entry.notes || "");
    setEntryDate(entry.date || new Date().toISOString().split("T")[0]);
    setEntryFormError(null);
    entryFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => amountInputRef.current?.focus(), 250);
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    setEntryFormError(null);

    if (!selectedReserve) {
      setEntryFormError("Please create or select a reserve first.");
      return;
    }

    const parsed = parseFloat(entryAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setEntryFormError("Please enter a valid positive amount.");
      return;
    }

    const safeCurrency = ["BDT", "USD", "EUR"].includes(entryCurrency)
      ? entryCurrency
      : primaryCurrency;
    const converted = convertAmount(parsed, safeCurrency, primaryCurrency, rates);
    const existing = editingEntryId
      ? entries.find((item) => item.id === editingEntryId)
      : undefined;

    const record: CustomReserveEntry = {
      id:
        editingEntryId ||
        `rese_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      reserveId: selectedReserve.id,
      type: entryType,
      amount: converted,
      originalAmount: parsed,
      originalCurrency: safeCurrency,
      location: entryLocation.trim() || undefined,
      source: entrySource.trim() || undefined,
      notes: entryNotes.trim() || undefined,
      date: entryDate || new Date().toISOString().split("T")[0],
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    saveCollectionItem("reserveEntries", record);
    const wasEditing = Boolean(editingEntryId);
    resetEntryForm();
    showToast(
      wasEditing
        ? "Entry updated"
        : `${entryType === "deposit" ? "Added" : "Withdrawn"} ${formatMoney(
            parsed,
            safeCurrency
          )} ${entryType === "deposit" ? "to" : "from"} ${selectedReserve.name}`
    );
  };

  const handleDeleteEntry = (entryId: string) => {
    deleteCollectionItem("reserveEntries", entryId);
    setConfirmDeleteEntryId(null);
    if (editingEntryId === entryId) resetEntryForm();
    showToast("Entry removed");
  };

  const selectedBalance = selectedReserve
    ? reserveStatsMap.get(selectedReserve.id)?.balance || 0
    : 0;
  const withdrawalWarning =
    entryType === "withdraw" &&
    !editingEntryId &&
    parseFloat(entryAmount) > 0 &&
    convertAmount(parseFloat(entryAmount), entryCurrency, primaryCurrency, rates) >
      selectedBalance;

  return (
    <div className="space-y-6 lg:space-y-7 text-ink pb-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
            <PiggyBank size={14} strokeWidth={2.2} />
            <span>Custom Reserve Vaults</span>
          </div>
          <h1 className="font-display text-[clamp(1.75rem,5vw,2.6rem)] font-bold leading-[1.08] tracking-[-0.03em] text-ink">
            Reserves
          </h1>
          <p className="text-[14px] text-ink-secondary max-w-2xl">
            Create your own custom reserves, name them anything you want, and add or withdraw money anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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

          <button
            type="button"
            onClick={openCreateReserve}
            className="os-btn-primary px-4 py-2.5 text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} strokeWidth={2.4} />
            <span>Create Reserve</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-positive bg-positive-bg px-3.5 py-2 rounded-2xl">
          <CheckCircle2 size={14} />
          <span>{toast}</span>
        </div>
      )}

      {/* Inline Create / Edit Reserve Form */}
      {showReserveForm && (
        <form
          onSubmit={handleSaveReserve}
          className="os-card-white p-5 sm:p-6 space-y-4 border border-ink/10"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
              {editingReserveId ? "Edit Reserve" : "Create New Reserve"}
            </h2>
            <button
              type="button"
              onClick={closeReserveForm}
              className="w-8 h-8 rounded-full bg-sage-soft hover:bg-sage text-ink flex items-center justify-center cursor-pointer"
              aria-label="Close form"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Reserve Name
              </label>
              <input
                ref={reserveNameInputRef}
                type="text"
                value={reserveName}
                onChange={(e) => setReserveName(e.target.value)}
                placeholder="e.g., Emergency Fund, Land Savings, Travel"
                maxLength={100}
                className="os-input w-full px-3.5 py-2.5 text-[14px]"
                required
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Purpose / Short Note (Optional)
              </label>
              <input
                type="text"
                value={reservePurpose}
                onChange={(e) => setReservePurpose(e.target.value)}
                placeholder="What is this reserve for?"
                maxLength={300}
                className="os-input w-full px-3.5 py-2.5 text-[14px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2.5 max-w-md">
            <div className="col-span-8">
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Target Goal Amount (Optional)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={reserveTarget}
                onChange={(e) => setReserveTarget(e.target.value)}
                placeholder="0.00"
                className="os-input w-full px-3.5 py-2.5 text-[14px] tabular-nums"
              />
            </div>
            <div className="col-span-4">
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                Currency
              </label>
              <select
                value={reserveTargetCurrency}
                onChange={(e) => setReserveTargetCurrency(e.target.value)}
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

          {reserveFormError && (
            <p className="text-[12.5px] font-medium text-negative bg-negative-bg px-3 py-2 rounded-[12px]">
              {reserveFormError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="os-btn-primary px-5 py-2.5 text-[13.5px] font-semibold cursor-pointer"
            >
              {editingReserveId ? "Save Changes" : "Create Reserve"}
            </button>
            <button
              type="button"
              onClick={closeReserveForm}
              className="px-4 py-2.5 rounded-[14px] bg-sage-soft hover:bg-sage text-ink text-[13px] font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* EMPTY STATE — Shown initially when no reserves exist */}
      {reserves.length === 0 ? (
        <section className="os-card-sage p-8 sm:p-14 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-card mx-auto flex items-center justify-center text-ink">
            <PiggyBank size={26} strokeWidth={1.9} />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.025em] text-ink">
              No reserves yet
            </h2>
            <p className="text-[14px] text-ink-secondary">
              Create your first custom reserve with any name you like, then start adding money to it anytime.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={openCreateReserve}
              className="os-btn-primary px-6 py-3 text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus size={17} strokeWidth={2.4} />
              <span>Create Reserve</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Summary Hero Card */}
          <section className="os-card-sage p-5 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-6 space-y-2 min-w-0">
                <div className="flex items-center gap-2 text-[13.5px] font-medium text-ink-secondary">
                  <Wallet size={16} />
                  <span>Total Across All Reserves</span>
                </div>
                <div className="os-kpi text-[clamp(1.9rem,5.5vw,2.85rem)] text-ink leading-none break-words">
                  {formatMoney(totalBalance, primaryCurrency)}
                </div>
                <p className="text-[13px] text-ink-secondary">
                  {reserves.length} {reserves.length === 1 ? "reserve" : "reserves"} ·{" "}
                  {entries.length} {entries.length === 1 ? "entry" : "entries"}
                </p>
              </div>

              <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-card/85 rounded-[20px] p-4 space-y-1 min-w-0">
                  <div className="text-[11.5px] font-medium text-ink-secondary">
                    Total Added
                  </div>
                  <div className="os-kpi text-[clamp(1.05rem,2.6vw,1.35rem)] text-positive break-words">
                    {formatMoney(totalDeposited, primaryCurrency)}
                  </div>
                </div>
                <div className="bg-card/85 rounded-[20px] p-4 space-y-1 min-w-0">
                  <div className="text-[11.5px] font-medium text-ink-secondary">
                    Withdrawn
                  </div>
                  <div className="os-kpi text-[clamp(1.05rem,2.6vw,1.35rem)] text-ink break-words">
                    {formatMoney(totalWithdrawn, primaryCurrency)}
                  </div>
                </div>
                <div className="bg-card/85 rounded-[20px] p-4 space-y-1 min-w-0 col-span-2 sm:col-span-1">
                  <div className="text-[11.5px] font-medium text-ink-secondary">
                    Active Reserves
                  </div>
                  <div className="os-kpi text-[clamp(1.05rem,2.6vw,1.35rem)] text-ink">
                    {reserves.length}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* User-Created Reserves Grid */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">
                Your Reserves
              </h2>
              <span className="text-[12px] text-ink-secondary">
                Select a reserve to view history or add cash
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {reserves.map((reserve) => {
                const stat = reserveStatsMap.get(reserve.id) || {
                  balance: 0,
                  deposited: 0,
                  withdrawn: 0,
                  count: 0,
                };
                const isSelected = selectedReserve?.id === reserve.id;
                const targetDisplay = getReserveTargetDisplay(reserve);
                const progressPct =
                  targetDisplay > 0
                    ? Math.min(100, Math.max(0, Math.round((stat.balance / targetDisplay) * 100)))
                    : null;

                return (
                  <div
                    key={reserve.id}
                    className={`rounded-[22px] p-5 transition-all border flex flex-col justify-between gap-4 ${
                      isSelected
                        ? "bg-card border-ink/25 shadow-[var(--shadow-card)]"
                        : "bg-sage-soft border-transparent hover:bg-sage"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedReserveId(reserve.id)}
                      className="text-left space-y-2 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-[15.5px] font-bold text-ink truncate">
                            {reserve.name}
                          </h3>
                          {reserve.purpose && (
                            <p className="text-[12px] text-ink-secondary truncate mt-0.5">
                              {reserve.purpose}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-ink-secondary tabular-nums shrink-0">
                          {stat.count} {stat.count === 1 ? "entry" : "entries"}
                        </span>
                      </div>

                      <div className="os-kpi text-[clamp(1.35rem,3.6vw,1.75rem)] text-ink break-words pt-1">
                        {formatMoney(stat.balance, primaryCurrency)}
                      </div>

                      {progressPct !== null && (
                        <div className="space-y-1 pt-1">
                          <div className="w-full h-2 rounded-full bg-track/70 overflow-hidden">
                            <div
                              style={{ width: `${progressPct}%` }}
                              className="h-full bg-ink rounded-full transition-all duration-300"
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-ink-secondary tabular-nums">
                            <span>{progressPct}% of goal</span>
                            <span>{formatMoney(targetDisplay, primaryCurrency)}</span>
                          </div>
                        </div>
                      )}
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-divider/70">
                      <button
                        type="button"
                        onClick={() => focusEntryForm(reserve.id, "deposit")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[12px] bg-nav text-white text-[12px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <Plus size={13} strokeWidth={2.5} />
                        <span>Add Cash</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditReserve(reserve)}
                          aria-label={`Edit ${reserve.name}`}
                          title="Edit reserve"
                          className="w-8 h-8 rounded-full bg-card hover:bg-sage text-ink flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Pencil size={13} />
                        </button>

                        {confirmDeleteReserveId === reserve.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteReserve(reserve.id)}
                              className="px-2 py-1 rounded-[10px] bg-negative text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReserveId(null)}
                              aria-label="Cancel delete reserve"
                              className="w-7 h-7 rounded-full bg-card text-ink flex items-center justify-center cursor-pointer"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReserveId(reserve.id)}
                            aria-label={`Delete ${reserve.name}`}
                            title="Delete reserve"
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
          </section>

          {/* Selected Reserve Detail Workspace: History (left) + Add/Withdraw Form (right) */}
          {selectedReserve && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
              {/* LEFT: Selected Reserve Locations & History */}
              <div className="lg:col-span-7 space-y-5">
                {selectedReserveLocations.length > 0 && (
                  <section className="os-card-white p-5 sm:p-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <MapPin size={16} strokeWidth={2.2} className="text-ink" />
                      <h2 className="text-[16px] font-semibold text-ink">
                        Where &ldquo;{selectedReserve.name}&rdquo; Money Is Kept
                      </h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedReserveLocations.map((loc) => (
                        <div
                          key={loc.name}
                          className="rounded-[16px] bg-sage-soft px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <span className="text-[13.5px] font-medium text-ink truncate">
                            {loc.name}
                          </span>
                          <span className="os-kpi text-[1.05rem] text-ink shrink-0">
                            {formatMoney(loc.net, primaryCurrency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="os-card-white p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink truncate">
                        {selectedReserve.name} History ({selectedReserveEntries.length})
                      </h2>
                    </div>

                    <div className="relative min-w-[180px]">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search notes, location..."
                        className="os-input w-full pl-8 pr-3 py-2 text-[12.5px]"
                      />
                    </div>
                  </div>

                  {selectedReserveEntries.length === 0 ? (
                    <div className="rounded-[20px] bg-sage-soft p-8 text-center space-y-1.5">
                      <p className="text-[14px] font-semibold text-ink">
                        No money added to {selectedReserve.name} yet
                      </p>
                      <p className="text-[13px] text-ink-secondary">
                        Use the form to add cash or record a withdrawal for this reserve.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedReserveEntries.map((entry) => {
                        const displayAmt = getDisplayAmount(entry);
                        const isDeposit = entry.type === "deposit";
                        const showOrig =
                          entry.originalCurrency &&
                          entry.originalAmount !== undefined &&
                          entry.originalCurrency !== primaryCurrency;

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
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px]">
                                  <span className="font-semibold text-ink">
                                    {isDeposit ? "Added Cash" : "Withdrawn"}
                                  </span>
                                  {entry.location && (
                                    <span className="text-[12px] text-ink-secondary">
                                      · Kept in{" "}
                                      <strong className="font-semibold text-ink">
                                        {entry.location}
                                      </strong>
                                    </span>
                                  )}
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
                                  <p className="text-[12.5px] text-ink-secondary break-words pt-0.5">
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
                                    {formatMoney(
                                      entry.originalAmount!,
                                      entry.originalCurrency!
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditEntry(entry)}
                                  aria-label="Edit entry"
                                  className="w-8 h-8 rounded-full bg-card hover:bg-sage text-ink flex items-center justify-center cursor-pointer transition-colors"
                                >
                                  <Pencil size={13} />
                                </button>
                                {confirmDeleteEntryId === entry.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEntry(entry.id)}
                                      className="px-2 py-1 rounded-[10px] bg-negative text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteEntryId(null)}
                                      aria-label="Cancel delete"
                                      className="w-7 h-7 rounded-full bg-card text-ink flex items-center justify-center cursor-pointer"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteEntryId(entry.id)}
                                    aria-label="Delete entry"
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

              {/* RIGHT: Add / Withdraw Form for Selected Reserve */}
              <div ref={entryFormRef} className="lg:col-span-5 lg:sticky lg:top-6">
                <form
                  onSubmit={handleSaveEntry}
                  className="os-card-white p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink truncate">
                      {editingEntryId
                        ? "Edit Entry"
                        : `Add / Withdraw · ${selectedReserve.name}`}
                    </h2>
                    {editingEntryId && (
                      <button
                        type="button"
                        onClick={resetEntryForm}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary hover:text-ink cursor-pointer shrink-0"
                      >
                        <RotateCcw size={13} />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>

                  {/* Reserve selector */}
                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                      Reserve
                    </label>
                    <select
                      value={selectedReserve.id}
                      onChange={(e) => setSelectedReserveId(e.target.value)}
                      className="os-input w-full px-3.5 py-2.5 text-[13.5px] font-semibold cursor-pointer"
                    >
                      {reserves.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Deposit / Withdraw toggle */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[16px] bg-sage-soft">
                    <button
                      type="button"
                      onClick={() => setEntryType("deposit")}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-[12px] text-[13px] font-semibold transition-all cursor-pointer ${
                        entryType === "deposit"
                          ? "bg-nav text-white shadow-xs"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      <ArrowDownLeft size={15} />
                      <span>Add Cash</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryType("withdraw")}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-[12px] text-[13px] font-semibold transition-all cursor-pointer ${
                        entryType === "withdraw"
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
                        value={entryAmount}
                        onChange={(e) => setEntryAmount(e.target.value)}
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
                        value={entryCurrency}
                        onChange={(e) => setEntryCurrency(e.target.value)}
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
                      This withdrawal exceeds the balance in {selectedReserve.name} (
                      {formatMoney(selectedBalance, primaryCurrency)}).
                    </p>
                  )}

                  {/* Date */}
                  <div>
                    <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">
                      Date
                    </label>
                    <input
                      type="date"
                      value={entryDate}
                      onChange={(e) => setEntryDate(e.target.value)}
                      className="os-input w-full px-3.5 py-2.5 text-[13.5px]"
                      required
                    />
                  </div>

                  {/* Location (optional) */}
                  <div className="space-y-2">
                    <label className="block text-[12px] font-medium text-ink-secondary">
                      Where is this money kept? (Optional)
                    </label>
                    <input
                      type="text"
                      value={entryLocation}
                      onChange={(e) => setEntryLocation(e.target.value)}
                      placeholder="e.g., Hand Cash, bKash, City Bank"
                      maxLength={120}
                      className="os-input w-full px-3.5 py-2.5 text-[13.5px]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {locationSuggestions.slice(0, 6).map((loc) => {
                        const active =
                          entryLocation.trim().toLowerCase() === loc.toLowerCase();
                        return (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => setEntryLocation(loc)}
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

                  {/* Source (optional) */}
                  <div className="space-y-2">
                    <label className="block text-[12px] font-medium text-ink-secondary">
                      {entryType === "deposit"
                        ? "From where? (Optional)"
                        : "Used for (Optional)"}
                    </label>
                    <input
                      type="text"
                      value={entrySource}
                      onChange={(e) => setEntrySource(e.target.value)}
                      placeholder={
                        entryType === "deposit"
                          ? "e.g., Salary, Business Profit, Cash"
                          : "e.g., Expense purpose"
                      }
                      maxLength={120}
                      className="os-input w-full px-3.5 py-2.5 text-[13.5px]"
                    />
                    {entryType === "deposit" && (
                      <div className="flex flex-wrap gap-1.5">
                        {SOURCE_SUGGESTIONS.map((src) => {
                          const active =
                            entrySource.trim().toLowerCase() === src.toLowerCase();
                          return (
                            <button
                              key={src}
                              type="button"
                              onClick={() => setEntrySource(src)}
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
                      Note (Optional)
                    </label>
                    <textarea
                      value={entryNotes}
                      onChange={(e) => setEntryNotes(e.target.value)}
                      placeholder="Any details to remember..."
                      rows={2}
                      maxLength={2000}
                      className="os-input w-full px-3.5 py-2.5 text-[13.5px] resize-none"
                    />
                  </div>

                  {entryFormError && (
                    <p className="text-[12.5px] font-medium text-negative bg-negative-bg px-3 py-2 rounded-[12px]">
                      {entryFormError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="os-btn-primary w-full py-3 text-[14px] font-semibold cursor-pointer"
                  >
                    {editingEntryId
                      ? "Update Entry"
                      : entryType === "deposit"
                      ? `Add Cash to ${selectedReserve.name}`
                      : `Withdraw from ${selectedReserve.name}`}
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
