/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Multi-Currency Utility Module
 */

export interface Currency {
  code: string;
  symbol: string;
  name: string;
}

export const SUPPORTED_CURRENCIES: Currency[] = [
  { code: "BDT", symbol: "৳", name: "Bangladeshi Taka" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
];

export const ALLOWED_CURRENCY_CODES = ["BDT", "USD", "EUR"] as const;

export const FALLBACK_RATES: Record<string, number> = {
  USD: 1.0,
  BDT: 117.5,
  EUR: 0.92,
};

export function normalizeCurrency(code?: string): string {
  const upper = String(code || "").trim().toUpperCase();
  if (ALLOWED_CURRENCY_CODES.includes(upper as (typeof ALLOWED_CURRENCY_CODES)[number])) {
    return upper;
  }
  return "USD";
}

export function getCurrency(code: string): Currency {
  const normalized = normalizeCurrency(code);
  return SUPPORTED_CURRENCIES.find((c) => c.code === normalized) || {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
  };
}

export function formatMoney(amount: number, currencyCode: string): string {
  const currency = getCurrency(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  const absFormatted = Math.abs(safe).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-${currency.symbol}${absFormatted}` : `${currency.symbol}${absFormatted}`;
}

export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number> = FALLBACK_RATES
): number {
  const safeAmount = Number(amount);
  if (!Number.isFinite(safeAmount) || safeAmount === 0) return 0;

  const from = normalizeCurrency(fromCurrency);
  const to = normalizeCurrency(toCurrency);
  if (from === to) return safeAmount;

  const getRate = (code: string) => {
    const r = Number(rates?.[code]);
    if (Number.isFinite(r) && r > 0) return r;
    return FALLBACK_RATES[code] || 1;
  };

  const fromRate = getRate(from);
  const toRate = getRate(to);
  // Convert fromCurrency to base USD, then USD to toCurrency
  const amountInUSD = safeAmount / fromRate;
  return amountInUSD * toRate;
}

/**
 * Checks for unreasonable input threshold discrepancies.
 * E.g., Entering 50000 USD thinking it's BDT, or 5 BDT thinking it's USD.
 */
export function validateCurrencyAmount(amount: number, currencyCode: string): { 
  isValid: boolean; 
  warning?: string; 
} {
  if (isNaN(amount) || amount <= 0) {
    return { isValid: false, warning: "Amount must be greater than 0." };
  }

  // Large USD warning
  if (currencyCode === "USD" && amount >= 50000) {
    return { 
      isValid: true, 
      warning: "Sanity check: You entered a large USD amount. Did you mean BDT or another currency?" 
    };
  }

  // Tiny BDT warning
  if (currencyCode === "BDT" && amount < 10) {
    return { 
      isValid: true, 
      warning: "Sanity check: You entered a very small BDT amount. Did you mean USD?" 
    };
  }

  return { isValid: true };
}
