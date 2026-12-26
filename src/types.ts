/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UserProfile {
  uid: string;
  email: string;
  monthlyBudget?: number;
  weeklyBudget?: number;
  primaryCurrency?: string; // e.g. "USD" or "BDT"
  inputCurrency?: string;   // e.g. "USD" or "BDT"
  customIncomeCategories?: string[];
  customExpenseCategories?: string[];
  customReserveCategories?: string[];
  createdAt: string;
}

export interface MobileBankingAppEntry {
  id: string;
  name: string;
  balance: number;
  currency: string; // "BDT" | "USD" | "EUR"
}

export interface AssetLiabilityEntry {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  cash: number;
  bankAccounts: number;
  mobileBanking: number;
  mobileBankingApps?: MobileBankingAppEntry[];
  investments: number;
  crypto: number;
  realEstate: number;
  businessEquity: number;
  receivables: number;
  liabilities: number;
  netWorth: number;
  originalCurrencies?: {
    cash?: string;
    bankAccounts?: string;
    mobileBanking?: string;
    investments?: string;
    crypto?: string;
    realEstate?: string;
    businessEquity?: string;
    receivables?: string;
    liabilities?: string;
  };
  originalAmounts?: {
    cash?: number;
    bankAccounts?: number;
    mobileBanking?: number;
    investments?: number;
    crypto?: number;
    realEstate?: number;
    businessEquity?: number;
    receivables?: number;
    liabilities?: number;
  };
  updatedAt: string;
}

export interface FinancialTransaction {
  id: string;
  type: "income" | "expense";
  amount: number; // Converted to user's primary/reporting currency
  originalAmount?: number;
  originalCurrency?: string;
  category: string;
  tags: string[];
  notes: string;
  description?: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface BusinessLog {
  id: string; // e.g. `${businessId}_${YYYY-MM}` or legacy `YYYY-MM`
  date: string;
  businessId?: string;
  businessName?: string;
  businessLogoUrl?: string;
  revenue: number;
  profit: number;
  burnRate: number;
  runway: number; // in months
  customers: number;
  kpis: string;
  originalCurrencies?: {
    revenue?: string;
    profit?: string;
    burnRate?: string;
  };
  originalAmounts?: {
    revenue?: number;
    profit?: number;
    burnRate?: number;
  };
  updatedAt: string;
}

export interface AIDecisionLog {
  id: string;
  question: string;
  answer: string;
  type: "query" | "cfo_briefing" | "what_if" | "decision";
  timestamp: string;
}

export interface BusinessIdea {
  id: string;
  name: string;
  description: string;
  mission?: string;
  vision?: string;
  industry?: string;
  targetMarket?: string;
  targetCustomer?: string;
  product?: string;
  revenueModel?: string;
  pricing?: string;
  customerSegments?: string;
  distributionChannels?: string;
  competitiveAdvantages?: string;
  startupCost?: number;
  monthlyExpenses?: number;
  revenueForecast?: number;
  profitForecast?: number;
  breakEven?: string;
  funding?: number;
  notes?: string;
  aiSummary?: string;
  createdAt: string;
  updatedAt: string;
  status: "idea" | "researching" | "building" | "testing" | "launching" | "active";
}

export interface ReserveEntry {
  id: string;
  type: "deposit" | "withdraw";
  amount: number; // Converted to user's primary/reporting currency at entry time
  originalAmount?: number;
  originalCurrency?: string; // "BDT" | "USD" | "EUR"
  category: string; // Purpose/category e.g. Future & Savings, Education, custom
  location: string; // Where the money is currently kept e.g. Hand Cash, bKash, City Bank FDR
  source?: string; // Where the cash came from e.g. Personal Cash, Business Profit
  notes?: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface CustomReserve {
  id: string;
  name: string;
  purpose?: string;
  targetAmount?: number;
  targetCurrency?: string; // "BDT" | "USD" | "EUR"
  createdAt: string;
  updatedAt: string;
}

export interface CustomReserveEntry {
  id: string;
  reserveId: string;
  type: "deposit" | "withdraw";
  amount: number; // Converted to user's primary currency at entry time
  originalAmount?: number;
  originalCurrency?: string; // "BDT" | "USD" | "EUR"
  location?: string;
  source?: string;
  notes?: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}


