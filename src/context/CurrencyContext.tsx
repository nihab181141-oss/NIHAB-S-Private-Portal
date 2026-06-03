/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from "react";
import { db } from "../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { FALLBACK_RATES, convertAmount } from "../utils/currency";

interface CurrencyContextType {
  rates: Record<string, number>;
  primaryCurrency: string; // The baseline reporting currency: "USD", "BDT", etc.
  inputCurrency: string;   // The baseline default input form currency: "USD", "BDT", etc.
  loadingRates: boolean;
  setSystemCurrencies: (primary: string, input: string) => Promise<void>;
  ratesTimestamp: string | null;
  refreshRates: () => Promise<void>;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ 
  children, 
  userId 
}: { 
  children: React.ReactNode; 
  userId: string | undefined;
}) {
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [primaryCurrency, setPrimaryCurrency] = useState("USD");
  const [inputCurrency, setInputCurrency] = useState("USD");
  const [loadingRates, setLoadingRates] = useState(false);
  const [ratesTimestamp, setRatesTimestamp] = useState<string | null>(null);

  // Fetch exchange rates from third-party api
  const fetchLiveRates = async () => {
    setLoadingRates(true);
    try {
      const cached = localStorage.getItem("cfo_exchange_rates");
      const cacheTime = localStorage.getItem("cfo_exchange_rates_time");
      
      // If cached less than 1 hour, reuse
      if (cached && cacheTime && Date.now() - parseInt(cacheTime) < 3600000) {
        const parsed = JSON.parse(cached);
        setRates(parsed);
        setRatesTimestamp(new Date(parseInt(cacheTime)).toLocaleTimeString());
        setLoadingRates(false);
        return;
      }

      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      if (!res.ok) throw new Error("API server returned error code");
      const data = await res.json();
      
      if (data && data.rates) {
        setRates(data.rates);
        localStorage.setItem("cfo_exchange_rates", JSON.stringify(data.rates));
        localStorage.setItem("cfo_exchange_rates_time", Date.now().toString());
        setRatesTimestamp(new Date().toLocaleTimeString());
      }
    } catch (e) {
      console.warn("Failed to fetch live exchange rates, deploying safe static fallbacks:", e);
      // fallback rates are already initialized in state
      setRatesTimestamp("Static Fallback Matrix");
    } finally {
      setLoadingRates(false);
    }
  };

  // Sync rates on load
  useEffect(() => {
    fetchLiveRates();
  }, []);

  // Sync user profiles preferences on login
  useEffect(() => {
    if (!userId) return;

    async function loadCurrencySettings() {
      try {
        const docRef = doc(db, "users", userId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.primaryCurrency) setPrimaryCurrency(data.primaryCurrency);
          if (data.inputCurrency) setInputCurrency(data.inputCurrency);
        }
      } catch (err) {
        console.error("Failed to load user currency baseline options:", err);
      }
    }

    loadCurrencySettings();
  }, [userId]);

  const setSystemCurrencies = async (primary: string, input: string) => {
    try {
      setPrimaryCurrency(primary);
      setInputCurrency(input);

      if (userId) {
        // Incrementally save to user doc
        const docRef = doc(db, "users", userId);
        const snap = await getDoc(docRef);
        const currentData = snap.exists() ? snap.data() : {};
        
        await setDoc(docRef, {
          ...currentData,
          primaryCurrency: primary,
          inputCurrency: input,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
    } catch (e) {
      console.error("Failed to persist system currency mappings:", e);
    }
  };

  return (
    <CurrencyContext.Provider value={{
      rates,
      primaryCurrency,
      inputCurrency,
      loadingRates,
      setSystemCurrencies,
      ratesTimestamp,
      refreshRates: fetchLiveRates
    }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error("useCurrency must be used inside a CurrencyProvider");
  }
  return context;
}
