/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from "react";
import { FALLBACK_RATES, normalizeCurrency } from "../utils/currency";
import { getLocalProfile, saveLocalProfile, subscribeLocalProfile } from "../services/localStore";

interface CurrencyContextType {
  rates: Record<string, number>;
  primaryCurrency: string;
  inputCurrency: string;
  loadingRates: boolean;
  setSystemCurrencies: (primary: string, input: string) => Promise<void>;
  ratesTimestamp: string | null;
  refreshRates: () => Promise<void>;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [primaryCurrency, setPrimaryCurrency] = useState(() => normalizeCurrency(getLocalProfile().primaryCurrency));
  const [inputCurrency, setInputCurrency] = useState(() => normalizeCurrency(getLocalProfile().inputCurrency));
  const [loadingRates, setLoadingRates] = useState(false);
  const [ratesTimestamp, setRatesTimestamp] = useState<string | null>(null);

  const fetchLiveRates = async () => {
    setLoadingRates(true);
    try {
      const cached = localStorage.getItem("cfo_exchange_rates");
      const cacheTime = localStorage.getItem("cfo_exchange_rates_time");

      if (cached && cacheTime && Date.now() - parseInt(cacheTime, 10) < 3600000) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === "object") {
          setRates({
            ...FALLBACK_RATES,
            ...parsed,
            USD: 1,
            BDT:
              Number.isFinite(Number(parsed.BDT)) && Number(parsed.BDT) > 0
                ? Number(parsed.BDT)
                : FALLBACK_RATES.BDT,
            EUR:
              Number.isFinite(Number(parsed.EUR)) && Number(parsed.EUR) > 0
                ? Number(parsed.EUR)
                : FALLBACK_RATES.EUR,
          });
          setRatesTimestamp(new Date(parseInt(cacheTime, 10)).toLocaleTimeString());
          setLoadingRates(false);
          return;
        }
      }

      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      if (!res.ok) throw new Error("Exchange rate fetch failed");
      const data = await res.json();

      if (data && data.rates && typeof data.rates === "object") {
        const merged = {
          ...FALLBACK_RATES,
          ...data.rates,
          USD: 1,
          BDT:
            Number.isFinite(Number(data.rates.BDT)) && Number(data.rates.BDT) > 0
              ? Number(data.rates.BDT)
              : FALLBACK_RATES.BDT,
          EUR:
            Number.isFinite(Number(data.rates.EUR)) && Number(data.rates.EUR) > 0
              ? Number(data.rates.EUR)
              : FALLBACK_RATES.EUR,
        };
        setRates(merged);
        localStorage.setItem("cfo_exchange_rates", JSON.stringify(merged));
        localStorage.setItem("cfo_exchange_rates_time", Date.now().toString());
        setRatesTimestamp(new Date().toLocaleTimeString());
      }
    } catch {
      setRates((prev) => ({ ...FALLBACK_RATES, ...prev }));
      setRatesTimestamp("Fallback Rates");
    } finally {
      setLoadingRates(false);
    }
  };

  useEffect(() => {
    fetchLiveRates();
    const unsub = subscribeLocalProfile((profile) => {
      if (profile.primaryCurrency) setPrimaryCurrency(normalizeCurrency(profile.primaryCurrency));
      if (profile.inputCurrency) setInputCurrency(normalizeCurrency(profile.inputCurrency));
    });
    return () => unsub();
  }, []);

  const setSystemCurrencies = async (primary: string, input: string) => {
    const safePrimary = normalizeCurrency(primary);
    const safeInput = normalizeCurrency(input);
    setPrimaryCurrency(safePrimary);
    setInputCurrency(safeInput);
    saveLocalProfile({ primaryCurrency: safePrimary, inputCurrency: safeInput });
  };

  return (
    <CurrencyContext.Provider
      value={{
        rates,
        primaryCurrency,
        inputCurrency,
        loadingRates,
        setSystemCurrencies,
        ratesTimestamp,
        refreshRates: fetchLiveRates,
      }}
    >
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
