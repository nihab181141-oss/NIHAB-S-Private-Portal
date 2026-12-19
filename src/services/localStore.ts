/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AIDecisionLog,
  AssetLiabilityEntry,
  BusinessIdea,
  BusinessLog,
  FinancialTransaction,
  LifeLog,
  StudyTask,
  UserProfile,
} from "../types";

export type CollectionName =
  | "transactions"
  | "networth"
  | "lifelogs"
  | "businesslogs"
  | "aidecisions"
  | "businessIdeas"
  | "studyTasks";

export interface CollectionTypeMap {
  transactions: FinancialTransaction;
  networth: AssetLiabilityEntry;
  lifelogs: LifeLog;
  businesslogs: BusinessLog;
  aidecisions: AIDecisionLog;
  businessIdeas: BusinessIdea;
  studyTasks: StudyTask;
}

const STORAGE_PREFIX = "nihab_lifeos_v2_";
const PROFILE_KEY = `${STORAGE_PREFIX}profile`;

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

function emit(key: string) {
  const subs = listeners.get(key);
  if (subs) {
    subs.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error("LocalStore listener error:", err);
      }
    });
  }
}

function subscribeKey(key: string, fn: Listener): () => void {
  if (!listeners.has(key)) {
    listeners.set(key, new Set());
  }
  listeners.get(key)!.add(fn);

  const handleStorage = (e: StorageEvent) => {
    if (e.key === key) fn();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    listeners.get(key)?.delete(fn);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function readRaw<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn(`Failed parsing localStorage key ${key}:`, err);
    return fallback;
  }
}

function writeRaw<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed writing localStorage key ${key}:`, err);
  }
  emit(key);
}

function sortCollection<K extends CollectionName>(name: K, items: CollectionTypeMap[K][]): CollectionTypeMap[K][] {
  const list = [...items];
  switch (name) {
    case "transactions":
      return (list as FinancialTransaction[]).sort((a, b) => {
        const d = (b.date || "").localeCompare(a.date || "");
        if (d !== 0) return d;
        return (b.createdAt || "").localeCompare(a.createdAt || "");
      }) as CollectionTypeMap[K][];
    case "networth":
    case "lifelogs":
    case "businesslogs":
      return (list as { date?: string }[]).sort((a, b) =>
        (b.date || "").localeCompare(a.date || "")
      ) as CollectionTypeMap[K][];
    case "aidecisions":
      return (list as AIDecisionLog[]).sort((a, b) =>
        (b.timestamp || "").localeCompare(a.timestamp || "")
      ) as CollectionTypeMap[K][];
    case "businessIdeas":
    case "studyTasks":
      return (list as { createdAt?: string }[]).sort((a, b) =>
        (b.createdAt || "").localeCompare(a.createdAt || "")
      ) as CollectionTypeMap[K][];
    default:
      return list;
  }
}

export function getCollection<K extends CollectionName>(name: K): CollectionTypeMap[K][] {
  const key = `${STORAGE_PREFIX}${name}`;
  const items = readRaw<CollectionTypeMap[K][]>(key, []);
  return sortCollection(name, Array.isArray(items) ? items : []);
}

export function subscribeCollection<K extends CollectionName>(
  name: K,
  callback: (items: CollectionTypeMap[K][]) => void
): () => void {
  const key = `${STORAGE_PREFIX}${name}`;
  callback(getCollection(name));
  return subscribeKey(key, () => {
    callback(getCollection(name));
  });
}

export function saveCollectionItem<K extends CollectionName>(
  name: K,
  item: CollectionTypeMap[K]
): void {
  const key = `${STORAGE_PREFIX}${name}`;
  const existing = getCollection(name);
  const idx = existing.findIndex((entry) => entry.id === item.id);
  const updated =
    idx >= 0
      ? existing.map((entry, i) => (i === idx ? item : entry))
      : [item, ...existing];
  writeRaw(key, sortCollection(name, updated));
}

export function patchCollectionItem<K extends CollectionName>(
  name: K,
  id: string,
  partial: Partial<CollectionTypeMap[K]>
): void {
  const key = `${STORAGE_PREFIX}${name}`;
  const existing = getCollection(name);
  const updated = existing.map((entry) =>
    entry.id === id ? ({ ...entry, ...partial } as CollectionTypeMap[K]) : entry
  );
  writeRaw(key, sortCollection(name, updated));
}

export function deleteCollectionItem<K extends CollectionName>(
  name: K,
  id: string
): void {
  const key = `${STORAGE_PREFIX}${name}`;
  const existing = getCollection(name);
  const updated = existing.filter((entry) => entry.id !== id);
  writeRaw(key, updated);
}

export function getCollectionItem<K extends CollectionName>(
  name: K,
  id: string
): CollectionTypeMap[K] | null {
  return getCollection(name).find((entry) => entry.id === id) || null;
}

const DEFAULT_PROFILE: UserProfile = {
  uid: "local",
  email: "",
  monthlyBudget: 0,
  weeklyBudget: 0,
  primaryCurrency: "USD",
  inputCurrency: "USD",
  createdAt: new Date().toISOString(),
};

export function getLocalProfile(): UserProfile {
  const stored = readRaw<Partial<UserProfile> | null>(PROFILE_KEY, null);
  return {
    ...DEFAULT_PROFILE,
    ...(stored || {}),
  };
}

export function saveLocalProfile(patch: Partial<UserProfile>): UserProfile {
  const current = getLocalProfile();
  const next: UserProfile = {
    ...current,
    ...patch,
    uid: "local",
  };
  writeRaw(PROFILE_KEY, next);
  return next;
}

export function subscribeLocalProfile(callback: (profile: UserProfile) => void): () => void {
  callback(getLocalProfile());
  return subscribeKey(PROFILE_KEY, () => {
    callback(getLocalProfile());
  });
}

export function exportLocalSnapshot(): string {
  const snapshot = {
    exportedAt: new Date().toISOString(),
    profile: getLocalProfile(),
    transactions: getCollection("transactions"),
    networth: getCollection("networth"),
    lifelogs: getCollection("lifelogs"),
    businesslogs: getCollection("businesslogs"),
    aidecisions: getCollection("aidecisions"),
    businessIdeas: getCollection("businessIdeas"),
    studyTasks: getCollection("studyTasks"),
  };
  return JSON.stringify(snapshot, null, 2);
}

export function clearAllLocalData(): void {
  const names: CollectionName[] = [
    "transactions",
    "networth",
    "lifelogs",
    "businesslogs",
    "aidecisions",
    "businessIdeas",
    "studyTasks",
  ];
  names.forEach((name) => {
    writeRaw(`${STORAGE_PREFIX}${name}`, []);
  });
  writeRaw(PROFILE_KEY, {
    ...DEFAULT_PROFILE,
    createdAt: new Date().toISOString(),
  });
}
