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
  createdAt: string;
}

export interface AssetLiabilityEntry {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  cash: number;
  bankAccounts: number;
  mobileBanking: number;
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

export interface LifeLog {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  studyHours: number;
  gym: boolean;
  sleepHours: number;
  prayersCount: number; // 0-5
  quranPages: number;
  productivityScore: number; // 0-100
  dailyHabits: string[];
  lifeScore: number; // calculated 0-100
  updatedAt: string;
}

export interface BusinessLog {
  id: string; // YYYY-MM-DD or MM-YYYY
  date: string;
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

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  goalLevel: "daily" | "weekly" | "monthly" | "exam";
  priority: "low" | "medium" | "high" | "critical";
  status: "pending" | "completed" | "archived";
  dueDate: string | null;
  dueTime: string | null;
  createdAt: string;
  updatedAt: string;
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
