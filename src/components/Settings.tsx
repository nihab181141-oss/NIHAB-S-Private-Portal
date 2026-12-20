/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { UserProfile } from "../types";
import {
  getLocalProfile,
  saveLocalProfile,
  exportLocalSnapshot,
  clearAllLocalData,
} from "../services/localStore";
import {
  CheckCircle2,
  Sliders,
  Globe,
  Coins,
  Sun,
  Moon,
  Download,
  Trash2,
  Cloud,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { auth, ALLOWED_OWNER_EMAIL } from "../firebase";
import { disableCloudSync } from "../services/localStore";
import { useCurrency } from "../context/CurrencyContext";
import { SUPPORTED_CURRENCIES } from "../utils/currency";

interface SettingsProps {
  theme: "light" | "midnight";
  setTheme: (next: "light" | "midnight") => void;
}

export default function Settings({ theme, setTheme }: SettingsProps) {
  const {
    primaryCurrency,
    inputCurrency,
    setSystemCurrencies,
    ratesTimestamp,
    refreshRates,
    loadingRates,
  } = useCurrency();

  const [profile, setProfile] = useState<UserProfile>(() => getLocalProfile());
  const [monthlyBudget, setMonthlyBudget] = useState("");
  const [weeklyBudget, setWeeklyBudget] = useState("");
  const [localPrimaryCurrency, setLocalPrimaryCurrency] = useState(primaryCurrency);
  const [localInputCurrency, setLocalInputCurrency] = useState(inputCurrency);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    const data = getLocalProfile();
    setProfile(data);
    setMonthlyBudget(data.monthlyBudget ? data.monthlyBudget.toString() : "");
    setWeeklyBudget(data.weeklyBudget ? data.weeklyBudget.toString() : "");
    setLocalPrimaryCurrency(data.primaryCurrency || primaryCurrency);
    setLocalInputCurrency(data.inputCurrency || inputCurrency);
  }, [primaryCurrency, inputCurrency]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");

    const parsedMonthly = parseFloat(monthlyBudget) || 0;
    const parsedWeekly = parseFloat(weeklyBudget) || 0;

    const updated = saveLocalProfile({
      monthlyBudget: parsedMonthly,
      weeklyBudget: parsedWeekly,
      primaryCurrency: localPrimaryCurrency,
      inputCurrency: localInputCurrency,
    });
    setProfile(updated);
    await setSystemCurrencies(localPrimaryCurrency, localInputCurrency);

    setSaving(false);
    setSuccessMsg("Preferences updated.");
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const handleExportJSON = () => {
    const json = exportLocalSnapshot();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nihabs-portal-backup-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSuccessMsg("Backup JSON exported.");
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const handleResetAll = () => {
    if (
      !window.confirm(
        "This will permanently clear all locally stored transactions, portfolio entries, business records, ventures, and preferences. Continue?"
      )
    ) {
      return;
    }
    clearAllLocalData();
    const fresh = getLocalProfile();
    setProfile(fresh);
    setMonthlyBudget("");
    setWeeklyBudget("");
    setLocalPrimaryCurrency("USD");
    setLocalInputCurrency("USD");
    setSystemCurrencies("USD", "USD");
    setSuccessMsg("All local data has been reset.");
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  return (
    <div id="settings-view" className="space-y-5 sm:space-y-6 w-full pb-8 text-left">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.85rem,5.2vw,2.35rem)] font-bold tracking-[-0.032em] leading-[1.06] text-ink">
            Settings
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Appearance, budget thresholds, currency engine, and local data backups.
          </p>
        </div>

        {successMsg && (
          <div className="inline-flex items-center gap-2 text-xs font-medium text-positive bg-positive-bg px-3.5 py-2 rounded-2xl self-start">
            <CheckCircle2 size={14} />
            <span>{successMsg}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Main Preferences */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          {/* Theme Appearance Card */}
          <div className="os-card-white p-4 sm:p-6 space-y-4 min-w-0 overflow-hidden">
            <div>
              <h2 className="text-[17px] font-semibold text-ink">Appearance</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Choose between soft pastel mint or dark midnight sage.
              </p>
            </div>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`p-4 rounded-2xl flex items-center gap-3 text-left transition-all cursor-pointer ${
                  theme === "light"
                    ? "bg-ink text-card"
                    : "bg-sage-soft text-ink hover:bg-sage"
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    theme === "light" ? "bg-white/15 text-card" : "bg-card text-ink"
                  }`}
                >
                  <Sun size={17} />
                </span>
                <div>
                  <span className="text-sm font-semibold block">Mint Light</span>
                  <span
                    className={`text-xs block ${
                      theme === "light" ? "text-card/70" : "text-ink-secondary"
                    }`}
                  >
                    Soft sage canvas
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme("midnight")}
                className={`p-4 rounded-2xl flex items-center gap-3 text-left transition-all cursor-pointer ${
                  theme === "midnight"
                    ? "bg-ink text-card"
                    : "bg-sage-soft text-ink hover:bg-sage"
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    theme === "midnight" ? "bg-black/15 text-card" : "bg-card text-ink"
                  }`}
                >
                  <Moon size={17} />
                </span>
                <div>
                  <span className="text-sm font-semibold block">Midnight Sage</span>
                  <span
                    className={`text-xs block ${
                      theme === "midnight" ? "text-card/70" : "text-ink-secondary"
                    }`}
                  >
                    Low-glare dark mode
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Budget & Currency Form */}
          <div className="os-card-white p-4 sm:p-6 min-w-0 overflow-hidden">
            <div className="flex items-center gap-2 mb-5">
              <Sliders size={17} className="text-ink" />
              <h2 className="text-[17px] font-semibold text-ink">Budgets & Currency</h2>
            </div>

            <form onSubmit={handleSavePreferences} className="space-y-6 text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Monthly Spending Limit
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={monthlyBudget}
                    onChange={(e) => setMonthlyBudget(e.target.value)}
                    placeholder="e.g. 5000"
                    className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                  />
                  <span className="text-[11px] text-ink-muted block">
                    Flags dashboard progress when monthly spending climbs.
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink-secondary">
                    Weekly Spending Cushion
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={weeklyBudget}
                    onChange={(e) => setWeeklyBudget(e.target.value)}
                    placeholder="e.g. 1200"
                    className="os-input w-full py-2.5 px-3.5 text-sm font-medium tabular-nums"
                  />
                  <span className="text-[11px] text-ink-muted block">
                    Enables weekly safe-to-spend tracking.
                  </span>
                </div>
              </div>

              <div className="pt-5 border-t border-divider space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-[15px] font-semibold text-ink flex items-center gap-2">
                    <Globe size={16} />
                    Currency Engine
                  </h3>
                  <span className="text-xs text-ink-secondary bg-sage-soft px-3 py-1 rounded-full self-start tabular-nums">
                    Synced: {ratesTimestamp || "Default"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Primary Display Currency
                    </label>
                    <select
                      value={localPrimaryCurrency}
                      onChange={(e) => setLocalPrimaryCurrency(e.target.value)}
                      className="os-input w-full py-2.5 px-3.5 text-sm font-medium cursor-pointer"
                    >
                      {SUPPORTED_CURRENCIES.map((cur) => (
                        <option key={cur.code} value={cur.code}>
                          {cur.code} — {cur.name} ({cur.symbol})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-ink-secondary">
                      Default Input Currency
                    </label>
                    <select
                      value={localInputCurrency}
                      onChange={(e) => setLocalInputCurrency(e.target.value)}
                      className="os-input w-full py-2.5 px-3.5 text-sm font-medium cursor-pointer"
                    >
                      {SUPPORTED_CURRENCIES.map((cur) => (
                        <option key={cur.code} value={cur.code}>
                          {cur.code} — {cur.name} ({cur.symbol})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="os-card-sage-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-ink-secondary leading-relaxed">
                    <Coins size={15} className="text-ink shrink-0 mt-0.5" />
                    <span>
                      Exchange rates update live with a 1-hour cache. Historical entries retain their original input amounts.
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={loadingRates}
                    onClick={() => refreshRates()}
                    className="bg-card hover:bg-sage text-ink text-xs font-semibold px-4 py-2 rounded-xl shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {loadingRates ? "Syncing..." : "Sync Rates"}
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="os-btn-primary w-full sm:w-auto px-6 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Preferences"}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Local Data Management */}
        <div className="space-y-5 min-w-0">
          <div className="os-card-sage p-4 sm:p-6 space-y-5 min-w-0 overflow-hidden">
            <div className="flex items-center gap-3">
              <img
                src={theme === "midnight" ? "/logo-light.png" : "/logo-dark.png"}
                alt="Nihab's Portal logo"
                className="w-10 h-10 object-contain bg-transparent shrink-0"
              />
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Nihab's Portal</h2>
                <p className="text-xs text-ink-secondary flex items-center gap-1">
                  <Cloud size={12} />
                  Synced live to Cloud Vault
                </p>
              </div>
            </div>

            <div className="os-card-sage-soft p-3.5 flex items-center gap-2.5 text-xs">
              <ShieldCheck size={15} className="text-positive shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold text-ink block truncate">
                  {ALLOWED_OWNER_EMAIL}
                </span>
                <span className="text-[11px] text-ink-secondary">
                  Exclusive owner sign-in enabled
                </span>
              </div>
            </div>

            <p className="text-xs text-ink-secondary leading-relaxed">
              All transactions, net worth snapshots, businesses, logos, ventures, and AI briefings save permanently to your private cloud database with instant offline browser caching.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleExportJSON}
                className="os-btn-primary w-full py-3 px-4 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download size={16} />
                <span>Export Backup JSON</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  disableCloudSync();
                  await signOut(auth);
                }}
                className="w-full py-3 px-4 rounded-2xl bg-card hover:bg-sage-soft text-ink text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>

              <button
                type="button"
                onClick={handleResetAll}
                className="w-full py-3 px-4 rounded-2xl bg-negative-bg text-negative text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Trash2 size={16} />
                <span>Reset All Data</span>
              </button>
            </div>

            {profile?.createdAt && (
              <div className="pt-4 border-t border-divider text-xs text-ink-secondary flex items-center justify-between">
                <span>Workspace Created</span>
                <span className="font-medium text-ink tabular-nums">
                  {new Date(profile.createdAt).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
