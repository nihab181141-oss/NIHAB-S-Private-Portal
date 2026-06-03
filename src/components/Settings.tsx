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
    <div id="settings-view" className="space-y-6 text-neutral-800 font-sans">
      {/* Title block */}
      <div className="flex items-center justify-between border-b border-neutral-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-neutral-200/80 flex items-center justify-center text-neutral-800 shadow-sm">
            <SettingsIcon size={20} />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-neutral-900">System Settings</h1>
            <p className="text-xs font-mono uppercase text-neutral-450 tracking-wider">AUTHORIZED TERMINAL GATEWAY</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="bg-[#828282] hover:bg-[#6c6c6c] text-white py-2.5 px-4 rounded-xl text-xs font-semibold tracking-wider flex items-center gap-2 cursor-pointer transition-colors duration-200 shadow-sm"
        >
          <LogOut size={14} className="text-white" />
          TERMINATE SESSION
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="animate-spin text-neutral-400" size={24} />
          <span className="text-xs text-neutral-450 font-mono">SYNCING TERMINAL MATRIX...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main configuration settings */}
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]"
            >
              <div className="flex items-center gap-2.5 mb-5 border-b border-neutral-100 pb-4">
                <Sliders className="text-neutral-500 font-mono" size={18} />
                <h2 className="text-sm font-bold tracking-widest uppercase text-neutral-900">System Parameters</h2>
              </div>

              {successMsg && (
                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3.5 mb-5 flex items-center gap-2.5 text-emerald-600 text-xs text-left font-sans">
                  <CheckCircle2 size={16} />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="bg-red-50 border border-red-105 rounded-xl p-3.5 mb-5 flex items-center gap-2.5 text-red-650 text-xs text-left font-sans">
                  <AlertCircle size={16} />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSaveBudgets} className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">
                      Monthly Spending Limit ($)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400">
                        <DollarSign size={14} />
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={monthlyBudget}
                        onChange={(e) => setMonthlyBudget(e.target.value)}
                        placeholder="e.g. 5000"
                        className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl pl-9 pr-4 py-2.5 text-sm text-neutral-800 placeholder-neutral-400 outline-none transition-colors font-semibold"
                      />
                    </div>
                    <span className="text-[10px] text-neutral-400 font-sans mt-1.5 block">
                      Enforces high-alert notifications when exceeded.
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">
                      Weekly Spending Cushion ($)
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-neutral-400">
                        <DollarSign size={14} />
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={weeklyBudget}
                        onChange={(e) => setWeeklyBudget(e.target.value)}
                        placeholder="e.g. 1200"
                        className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl pl-9 pr-4 py-2.5 text-sm text-neutral-800 placeholder-neutral-400 outline-none transition-colors font-semibold"
                      />
                    </div>
                    <span className="text-[10px] text-neutral-400 font-sans mt-1.5 block">
                      Calculates safe daily thresholds automatically.
                    </span>
                  </div>
                </div>

                {/* Unified Currency Engine System Parameters */}
                <div className="border-t border-neutral-100 pt-5 mt-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wider uppercase text-neutral-400 flex items-center gap-2">
                      <Globe size={14} className="text-neutral-400" /> Currency Engine Settings
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] font-mono text-neutral-400 uppercase bg-neutral-50 px-2 py-0.5 rounded border border-neutral-155">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
                      <span>Rates Sync: {ratesTimestamp || "Default"}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-1.5 text-left">
                      <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">
                        Primary Display Currency
                      </label>
                      <select
                        value={localPrimaryCurrency}
                        onChange={(e) => setLocalPrimaryCurrency(e.target.value)}
                        className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl px-3.5 py-2.5 text-sm text-neutral-800 font-semibold outline-none transition-colors cursor-pointer"
                      >
                        {SUPPORTED_CURRENCIES.map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.code} - {cur.name} ({cur.symbol})
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-neutral-400 font-sans mt-1.5 block">
                        Main reporting standard across Dashboard modules.
                      </span>
                    </div>

                    <div className="space-y-1.5 text-left">
                      <label className="block text-[10px] font-sans font-semibold uppercase text-neutral-400 tracking-wider">
                        Default Form Input Currency
                      </label>
                      <select
                        value={localInputCurrency}
                        onChange={(e) => setLocalInputCurrency(e.target.value)}
                        className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl px-3.5 py-2.5 text-sm text-neutral-800 font-semibold outline-none transition-colors cursor-pointer"
                      >
                        {SUPPORTED_CURRENCIES.map((cur) => (
                          <option key={cur.code} value={cur.code}>
                            {cur.code} - {cur.name} ({cur.symbol})
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-neutral-400 font-sans mt-1.5 block">
                        Presumed currency pre-selected in monetary inputs.
                      </span>
                    </div>
                  </div>

                  <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-150 flex items-center justify-between text-xs mt-3">
                    <div className="flex items-center gap-2.5 text-neutral-500 font-sans leading-relaxed text-left">
                      <Coins size={16} className="text-neutral-400 shrink-0" />
                      <span>
                        All historical records preserve their absolute raw input values permanently. Exchange rates are queried via live encrypted web-sockets securely.
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={loadingRates}
                      onClick={() => refreshRates()}
                      className="bg-white border border-neutral-200 hover:border-neutral-400 text-neutral-700 py-1.5 px-3 rounded-lg text-[10px] font-mono uppercase font-bold shrink-0 shadow-sm transition-colors cursor-pointer"
                    >
                      {loadingRates ? "Syncing..." : "Sync Rates"}
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-100 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-[#828282] hover:bg-[#6c6c6c] text-white font-bold py-2.5 px-6 rounded-xl text-xs uppercase tracking-wider transition-colors duration-200 shadow-sm cursor-pointer disabled:opacity-50"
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
              className="bg-white border border-neutral-200/80 rounded-[24px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.015)]"
            >
              <div className="flex items-center gap-2.5 mb-4 border-b border-neutral-100 pb-3">
                <ShieldCheck className="text-emerald-505" size={18} />
                <h2 className="text-sm font-bold tracking-widest uppercase text-neutral-900">System Integrity Checklist</h2>
              </div>
              <div className="space-y-4 text-xs font-sans text-neutral-500 text-left">
                <div className="flex items-start gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0 animate-pulse" />
                  <div>
                    <span className="text-neutral-900 block font-bold text-xs uppercase tracking-wider mb-0.5">Single-User Enforcement</span>
                    Strict Cloud Access limited strictly to Nihab (<span className="text-emerald-600 font-bold">nihabalmahjabin@gmail.com</span>). All other registration pathways auto-reject.
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0 animate-pulse" />
                  <div>
                    <span className="text-neutral-900 block font-bold text-xs uppercase tracking-wider mb-0.5">Cloud Database Sharding</span>
                    Structured Firestore blueprint deployed matching <span className="text-emerald-600 font-bold">asia-east1</span> schema and strict type verification.
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0 animate-pulse" />
                  <div>
                    <span className="text-neutral-900 block font-bold text-xs uppercase tracking-wider mb-0.5">Zero-Trust Security Filters</span>
                    Row-Level Security rules prevent shadow writes, cross-token exploits, and document ID string poisoning.
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Quick-Stats / Info profile */}
          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white border border-neutral-200/80 rounded-[24px] p-6 relative overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.015)]"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
              
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-neutral-400 mb-4">Core Identity Metadata</h2>
              
              <div className="mt-2 space-y-4 text-xs font-sans text-left">
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 uppercase block">Account Owner</span>
                  <span className="text-sm font-semibold text-neutral-800 font-mono">Nihab (Primary Client)</span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 uppercase block">Authorized Email</span>
                  <span className="text-sm font-semibold text-emerald-600 font-mono">nihabalmahjabin@gmail.com</span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 uppercase block">Security Clearance</span>
                  <span className="text-[10.5px] font-bold text-amber-700 bg-amber-50 border border-amber-100 py-0.5 px-2.5 rounded-lg inline-block mt-1 uppercase tracking-wider">
                    Master Admin CFO
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-neutral-400 uppercase block">Database Connection URL</span>
                  <span className="text-[11px] font-semibold text-neutral-500 font-mono truncate block mt-1">
                    {profile?.uid ? `firestore://databases/default/users/${profile.uid}` : "Initializing..."}
                  </span>
                </div>
                {profile?.createdAt && (
                  <div>
                    <span className="text-[10px] font-mono text-neutral-400 uppercase block">System Registered Since</span>
                    <span className="text-xs font-semibold text-neutral-600 font-sans">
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
