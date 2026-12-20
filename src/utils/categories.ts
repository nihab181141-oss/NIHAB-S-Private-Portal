/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile } from "../types";
import { getLocalProfile, saveLocalProfile } from "../services/localStore";

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Food",
  "Travel",
  "Business Core",
  "Education",
  "Gym & Fitness",
  "Studies & Books",
  "Life & Subscriptions",
  "Investment Outlay",
  "Crypto Outlay",
  "Miscellany",
];

export const DEFAULT_INCOME_CATEGORIES = [
  "Salary",
  "Freelancing Earnings",
  "Business Profit Draw",
  "Dividend/Yield",
  "Miscellany",
];

const MAX_CUSTOM_CATEGORIES = 40;
const MAX_CATEGORY_LENGTH = 60;

export function getCustomCategories(
  type: "income" | "expense",
  profile?: UserProfile | null
): string[] {
  const source = profile ?? getLocalProfile();
  const raw =
    type === "income" ? source.customIncomeCategories : source.customExpenseCategories;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => String(c || "").trim())
    .filter(Boolean)
    .slice(0, MAX_CUSTOM_CATEGORIES);
}

export function getCategoriesForType(
  type: "income" | "expense",
  profile?: UserProfile | null
): string[] {
  const defaults =
    type === "income" ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  const custom = getCustomCategories(type, profile);
  const seen = new Set<string>();
  const combined: string[] = [];

  [...defaults, ...custom].forEach((cat) => {
    const key = cat.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(cat);
    }
  });
  return combined;
}

export function getAllCategories(profile?: UserProfile | null): string[] {
  const seen = new Set<string>();
  const all: string[] = [];
  [...getCategoriesForType("expense", profile), ...getCategoriesForType("income", profile)].forEach(
    (cat) => {
      const key = cat.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        all.push(cat);
      }
    }
  );
  return all;
}

export function isCustomCategory(
  type: "income" | "expense",
  category: string,
  profile?: UserProfile | null
): boolean {
  const defaults =
    type === "income" ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  const lower = category.trim().toLowerCase();
  if (defaults.some((d) => d.toLowerCase() === lower)) return false;
  return getCustomCategories(type, profile).some((c) => c.toLowerCase() === lower);
}

/**
 * Adds a custom income or expense category permanently to the owner profile
 * (persists live in Cloud Firestore + local browser cache).
 * Returns the normalized category name to select.
 */
export function saveCustomCategory(
  type: "income" | "expense",
  rawName: string
): string {
  const cleaned = rawName.trim().replace(/\s+/g, " ").slice(0, MAX_CATEGORY_LENGTH);
  if (!cleaned) return "";

  const defaults =
    type === "income" ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  const existingDefault = defaults.find((d) => d.toLowerCase() === cleaned.toLowerCase());
  if (existingDefault) return existingDefault;

  const profile = getLocalProfile();
  const currentCustom = getCustomCategories(type, profile);
  const existingCustom = currentCustom.find((c) => c.toLowerCase() === cleaned.toLowerCase());
  if (existingCustom) return existingCustom;

  const nextCustom = [...currentCustom, cleaned].slice(-MAX_CUSTOM_CATEGORIES);
  if (type === "income") {
    saveLocalProfile({ customIncomeCategories: nextCustom });
  } else {
    saveLocalProfile({ customExpenseCategories: nextCustom });
  }
  return cleaned;
}

export function deleteCustomCategory(type: "income" | "expense", name: string): void {
  const profile = getLocalProfile();
  const lower = name.trim().toLowerCase();
  const nextCustom = getCustomCategories(type, profile).filter(
    (c) => c.toLowerCase() !== lower
  );
  if (type === "income") {
    saveLocalProfile({ customIncomeCategories: nextCustom });
  } else {
    saveLocalProfile({ customExpenseCategories: nextCustom });
  }
}
