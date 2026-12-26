/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile } from "../types";
import { getLocalProfile, saveLocalProfile } from "../services/localStore";

export const DEFAULT_RESERVE_CATEGORIES = [
  "Future & Savings",
  "Education",
  "Health & Care",
  "Gift & Surprise",
  "Emergency",
  "Travel",
];

export const DEFAULT_RESERVE_LOCATIONS = [
  "Hand Cash",
  "Bank Account",
  "bKash",
  "Nagad",
  "FDR / Savings",
  "Home Locker",
];

export const DEFAULT_RESERVE_SOURCES = [
  "Personal Cash",
  "Bank Account",
  "Mobile Banking",
  "Business Profit",
  "Salary",
  "Gift",
];

const MAX_CUSTOM_CATEGORIES = 40;
const MAX_CATEGORY_LENGTH = 60;

export function getCustomReserveCategories(profile?: UserProfile | null): string[] {
  const source = profile ?? getLocalProfile();
  const raw = source.customReserveCategories;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => String(c || "").trim())
    .filter(Boolean)
    .slice(0, MAX_CUSTOM_CATEGORIES);
}

export function getReserveCategories(profile?: UserProfile | null): string[] {
  const custom = getCustomReserveCategories(profile);
  const seen = new Set<string>();
  const combined: string[] = [];

  [...DEFAULT_RESERVE_CATEGORIES, ...custom].forEach((cat) => {
    const key = cat.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(cat);
    }
  });
  return combined;
}

export function isCustomReserveCategory(
  category: string,
  profile?: UserProfile | null
): boolean {
  const lower = category.trim().toLowerCase();
  if (DEFAULT_RESERVE_CATEGORIES.some((d) => d.toLowerCase() === lower)) return false;
  return getCustomReserveCategories(profile).some((c) => c.toLowerCase() === lower);
}

/**
 * Adds a custom reserve category permanently to the owner profile
 * (persists live in Cloud Firestore + local browser cache).
 */
export function saveCustomReserveCategory(rawName: string): string {
  const cleaned = rawName.trim().replace(/\s+/g, " ").slice(0, MAX_CATEGORY_LENGTH);
  if (!cleaned) return "";

  const existingDefault = DEFAULT_RESERVE_CATEGORIES.find(
    (d) => d.toLowerCase() === cleaned.toLowerCase()
  );
  if (existingDefault) return existingDefault;

  const profile = getLocalProfile();
  const currentCustom = getCustomReserveCategories(profile);
  const existingCustom = currentCustom.find(
    (c) => c.toLowerCase() === cleaned.toLowerCase()
  );
  if (existingCustom) return existingCustom;

  const nextCustom = [...currentCustom, cleaned].slice(-MAX_CUSTOM_CATEGORIES);
  saveLocalProfile({ customReserveCategories: nextCustom });
  return cleaned;
}

export function deleteCustomReserveCategory(name: string): void {
  const profile = getLocalProfile();
  const lower = name.trim().toLowerCase();
  const nextCustom = getCustomReserveCategories(profile).filter(
    (c) => c.toLowerCase() !== lower
  );
  saveLocalProfile({ customReserveCategories: nextCustom });
}
