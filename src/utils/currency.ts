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
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "BDT", symbol: "৳", name: "Bangladeshi Taka" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" }
];

export const FALLBACK_RATES: Record<string, number> = {
  USD: 1.0,
  BDT: 117.5,
  EUR: 0.92,
  GBP: 0.78,
  JPY: 156.4,
  CAD: 1.36,
  AUD: 1.51,
  SGD: 1.34
};

export function getCurrency(code: string): Currency {
  return SUPPORTED_CURRENCIES.find(c => c.code === code) || { code: "USD", symbol: "$", name: "US Dollar" };
}

export function formatMoney(amount: number, currencyCode: string): string {
  const currency = getCurrency(currencyCode);
  return `${currency.symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Record<string, number> = FALLBACK_RATES
): number {
  if (!amount || isNaN(amount)) return 0;
  const fromRate = rates[fromCurrency] || FALLBACK_RATES[fromCurrency] || 1;
  const toRate = rates[toCurrency] || FALLBACK_RATES[toCurrency] || 1;
  // Convert fromCurrency to base USD, then USD to toCurrency
  const amountInUSD = amount / fromRate;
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
