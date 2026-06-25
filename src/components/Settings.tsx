/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { db, OperationType, handleFirestoreError } from "../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { UserProfile } from "../types";
import { Settings as SettingsIcon, ShieldCheck, DollarSign, LogOut, CheckCircle2, Sliders, RefreshCw, AlertCircle, Globe, Coins } from "lucide-react";
import { motion } from "motion/react";
import { useCurrency } from "../context/CurrencyContext";
import { SUPPORTED_CURRENCIES } from "../utils/currency";

interface SettingsProps {
  userId: string;
  onLogout: () => void;
}

export default function Settings({ userId, onLogout }: SettingsProps) {
  const { primaryCurrency, inputCurrency, setSystemCurrencies, ratesTimestamp, refreshRates, loadingRates } = useCurrency();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [monthlyBudget, setMonthlyBudget] = useState("");
  const [weeklyBudget, setWeeklyBudget] = useState("");
  const [localPrimaryCurrency, setLocalPrimaryCurrency] = useState(primaryCurrency);
  const [localInputCurrency, setLocalInputCurrency] = useState(inputCurrency);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const docPath = `users/${userId}`;

  useEffect(() => {
    setLocalPrimaryCurrency(primaryCurrency);
    setLocalInputCurrency(inputCurrency);
  }, [primaryCurrency, inputCurrency]);

  useEffect(() => {
    async function loadSettings() {
      setLoading(true);
      try {
        const docRef = doc(db, "users", userId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfile;
          setProfile(data);
          setMonthlyBudget(data.monthlyBudget?.toString() || "");
          setWeeklyBudget(data.weeklyBudget?.toString() || "");
          if (data.primaryCurrency) setLocalPrimaryCurrency(data.primaryCurrency);
          if (data.inputCurrency) setLocalInputCurrency(data.inputCurrency);
        } else {
          // Initialize empty profile
          const initialProfile: UserProfile = {
            uid: userId,
            email: "nihabalmahjabin@gmail.com",
            primaryCurrency: "USD",
            inputCurrency: "USD",
            createdAt: new Date().toISOString(),
          };
          setProfile(initialProfile);
          await setDoc(docRef, initialProfile);
        }
      } catch (err: any) {
        console.error(err);
        setErrorMsg("Failed to read master parameters from cloud.");
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, [userId]);

  const handleSaveBudgets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");

    try {
      const parsedMonthly = parseFloat(monthlyBudget) || 0;
      const parsedWeekly = parseFloat(weeklyBudget) || 0;

      const updatedProfile: UserProfile = {
        uid: userId,
        email: "nihabalmahjabin@gmail.com",
        monthlyBudget: parsedMonthly,
        weeklyBudget: parsedWeekly,
        primaryCurrency: localPrimaryCurrency,
        inputCurrency: localInputCurrency,
        createdAt: profile?.createdAt || new Date().toISOString(),
      };

      await setDoc(doc(db, "users", userId), updatedProfile);
      setProfile(updatedProfile);
      await setSystemCurrencies(localPrimaryCurrency, localInputCurrency);
      setSuccessMsg("System parameter matrix deployed successfully.");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      console.error(err);
      handleFirestoreError(err, OperationType.WRITE, docPath);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="settings-view" className="space-y-8 text-neutral-800 dark:text-neutral-200 font-sans text-left max-w-5xl mx-auto pb-12 animate-fade-in">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-100 dark:border-neutral-850 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 flex items-center justify-center text-neutral-800 dark:text-white shadow-xs">
            <SettingsIcon size={18} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-white">System Settings</h1>
            <p className="text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-505 tracking-wider mt-0.5">AUTHORIZED NIHAB'S PORTAL SECURE PARAMETER GATEWAY</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="bg-neutral-900 hover:bg-neutral-850 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white py-2.5 px-4 rounded-xl text-xs font-semibold tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all border border-transparent dark:border-neutral-700/50"
        >
          <LogOut size={13} className="text-white" />
          <span>TERMINATE PORTAL SESSION</span>
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="animate-spin text-neutral-400" size={24} />
          <span className="text-xs text-neutral-400 font-mono">SYNCING TERMINAL MATRIX...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main configuration settings */}
          <div className="lg:col-span-2 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)]"
            >
              <div className="flex items-center gap-2.5 mb-6 border-b border-neutral-100 dark:border-neutral-850 pb-4">
                <Sliders className="text-neutral-500" size={16} />
                <h2 className="text-sm font-semibold tracking-tight text-neutral-900 dark:text-white font-sans">System Parameters</h2>
              </div>

              {successMsg && (
                <div className="bg-emerald-50 dark:bg-emerald-950/15 border border-emerald-100 dark:border-emerald-950/30 rounded-2xl p-4 mb-6 flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 text-xs text-left font-sans font-semibold">
                  <CheckCircle2 size={16} />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="bg-red-50 dark:bg-red-950/15 border border-red-100 dark:border-red-950/30 rounded-2xl p-4 mb-6 flex items-center gap-2.5 text-red-650 dark:text-red-400 text-xs text-left font-sans font-semibold">
                  <AlertCircle size={16} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSaveBudgets} className="space-y-6 text-left">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs font-sans">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">
                      Monthly Spending Limit ($)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400">
                        <DollarSign size={13} />
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={monthlyBudget}
                        onChange={(e) => setMonthlyBudget(e.target.value)}
                        placeholder="e.g. 5000"
                        className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-neutral-400 rounded-xl pl-9 pr-4 py-2.5 text-xs text-neutral-800 dark:text-white placeholder-neutral-400 outline-none transition-all font-semibold shadow-xs"
                      />
                    </div>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-sans mt-1 block">
                      Triggers dashboard warning diagnostics when breached.
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">
                      Weekly Spending Cushion ($)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400">
                        <DollarSign size={13} />
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={weeklyBudget}
                        onChange={(e) => setWeeklyBudget(e.target.value)}
                        placeholder="e.g. 1200"
                        className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-neutral-400 rounded-xl pl-9 pr-4 py-2.5 text-xs text-neutral-800 dark:text-white placeholder-neutral-400 outline-none transition-all font-semibold shadow-xs"
                      />
                    </div>
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-sans mt-1 block">
                      Enables dynamic daily safe budget evaluations.
                    </span>
                  </div>
                </div>

                {/* Unified Currency Engine System Parameters */}
                <div className="border-t border-neutral-100 dark:border-neutral-850 pt-6 mt-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <h3 className="text-xs font-bold tracking-wider uppercase text-neutral-400 dark:text-neutral-505 flex items-center gap-2">
                      <Globe size={14} className="text-neutral-400 dark:text-neutral-500" /> Currency Engine Settings
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-neutral-400 dark:text-neutral-500 uppercase bg-neutral-50 dark:bg-neutral-950/20 px-2.5 py-1 rounded-lg border border-neutral-150 dark:border-neutral-850 self-start">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      <span>Rates Sync: {ratesTimestamp || "Default"}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs font-sans">
                    <div className="space-y-1.5 text-left">
                      <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">
                        Primary Display Currency
                      </label>
                      <select
                        value={localPrimaryCurrency}
                        onChange={(e) => setLocalPrimaryCurrency(e.target.value)}
                        className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-neutral-400 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 dark:text-white font-semibold outline-none transition-all cursor-pointer shadow-xs"
                      >
                        {SUPPORTED_CURRENCIES.map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.code} - {cur.name} ({cur.symbol})
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-sans mt-1.5 block">
                        Main reporting standard across Dashboard modules.
                      </span>
                    </div>

                    <div className="space-y-1.5 text-left">
                      <label className="block text-[10px] font-mono uppercase text-neutral-400 dark:text-neutral-550 tracking-wider">
                        Default Form Input Currency
                      </label>
                      <select
                        value={localInputCurrency}
                        onChange={(e) => setLocalInputCurrency(e.target.value)}
                        className="w-full bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-neutral-400 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 dark:text-white font-semibold outline-none transition-all cursor-pointer shadow-xs"
                      >
                        {SUPPORTED_CURRENCIES.map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.code} - {cur.name} ({cur.symbol})
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-sans mt-1.5 block">
                        Monetary pre-selection assigned on transaction entries.
                      </span>
                    </div>
                  </div>

                  <div className="bg-neutral-50 dark:bg-neutral-955/15 rounded-2xl p-4 border border-neutral-150 dark:border-neutral-850 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2.5 text-neutral-500 dark:text-neutral-400 font-sans leading-normal text-left">
                      <Coins size={15} className="text-neutral-400 dark:text-neutral-500 shrink-0 mt-0.5" />
                      <span>
                        Exchange rates are loaded dynamically over a secure client network and updated in real time. Historical transaction values are preserved at absolute raw entry scales.
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={loadingRates}
                      onClick={() => refreshRates()}
                      className="bg-white dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-750 text-neutral-700 dark:text-neutral-300 py-2 px-3.5 rounded-xl text-[10px] font-mono uppercase font-bold shrink-0 shadow-xs transition-colors cursor-pointer"
                    >
                      {loadingRates ? "Syncing..." : "Sync Rates"}
                    </button>
                  </div>
                </div>

                <div className="pt-5 border-t border-neutral-100 dark:border-neutral-850 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-neutral-900 hover:bg-neutral-850 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-white font-semibold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 shadow-xs border border-transparent dark:border-neutral-700/50"
                  >
                    {saving ? "Deploying..." : "Update Master Parameters"}
                  </button>
                </div>
              </form>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 md:p-8 shadow-[0_4px_12px_rgb(0,0,0,0.01)] text-left"
            >
              <div className="flex items-center gap-2.5 mb-5 border-b border-neutral-100 dark:border-neutral-850 pb-3">
                <ShieldCheck className="text-emerald-505" size={16} />
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-white font-sans">System Integrity Checklist</h2>
              </div>
              <div className="space-y-4 text-xs font-sans text-neutral-500 dark:text-neutral-400">
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0 animate-pulse" />
                  <div>
                    <span className="text-neutral-900 dark:text-white block font-bold text-xs uppercase tracking-wider mb-0.5">Enforced Identity Shield</span>
                    Access limits mapped strictly to client (<span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono">nihabalmahjabin@gmail.com</span>). Additional signups block immediately.
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0 animate-pulse" />
                  <div>
                    <span className="text-neutral-900 dark:text-white block font-bold text-xs uppercase tracking-wider mb-0.5">Secure Datastore Schema</span>
                    Persistent document nodes synced directly against <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono">asia-east1</span> Firebase servers.
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0 animate-pulse" />
                  <div>
                    <span className="text-neutral-900 dark:text-white block font-bold text-xs uppercase tracking-wider mb-0.5">Row-Level Security Controls</span>
                    Granular Firestore security policies prevent unauthorized updates, injection exploits, or namespace modifications.
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Quick-Stats / Info profile */}
          <div className="space-y-6 text-left">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-neutral-900 border border-neutral-150 dark:border-neutral-850 rounded-3xl p-6 relative overflow-hidden shadow-[0_4px_12px_rgb(0,0,0,0.01)]"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
              
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 dark:text-neutral-500 mb-4">Core Identity Metadata</h2>
              
              <div className="mt-2 space-y-4 text-xs font-sans">
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-505 uppercase block">Account Owner</span>
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 font-mono">Nihab (Primary Client)</span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-505 uppercase block">Authorized Email</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">nihabalmahjabin@gmail.com</span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-505 uppercase block">Security Clearance</span>
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 dark:bg-amber-950/15 border border-amber-100 dark:border-amber-950/30 py-0.5 px-2 rounded-md inline-block mt-1 uppercase tracking-wider">
                    Master Admin CFO
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-505 uppercase block">Database Connection URL</span>
                  <span className="text-[10.5px] font-bold text-neutral-500 font-mono truncate block mt-1">
                    {profile?.uid ? `firestore://databases/default/users/${profile.uid}` : "Initializing..."}
                  </span>
                </div>
                {profile?.createdAt && (
                  <div>
                    <span className="text-[10px] font-mono text-neutral-400 dark:text-neutral-505 uppercase block">System Registered Since</span>
                    <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 font-sans block mt-1">
                      {new Date(profile.createdAt).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  );
}
