/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  auth,
  db,
  handleFirestoreError,
  isAuthorizedUser,
  OperationType,
} from "../firebase";
import {
  AIDecisionLog,
  AssetLiabilityEntry,
  BusinessIdea,
  BusinessLog,
  FinancialTransaction,
  ReserveEntry,
  CustomReserve,
  CustomReserveEntry,
  UserProfile,
} from "../types";

export type CollectionName =
  | "transactions"
  | "networth"
  | "businesslogs"
  | "aidecisions"
  | "businessIdeas"
  | "ahanaReserve"
  | "reserves"
  | "reserveEntries";

export interface CollectionTypeMap {
  transactions: FinancialTransaction;
  networth: AssetLiabilityEntry;
  businesslogs: BusinessLog;
  aidecisions: AIDecisionLog;
  businessIdeas: BusinessIdea;
  ahanaReserve: ReserveEntry;
  reserves: CustomReserve;
  reserveEntries: CustomReserveEntry;
}

export interface StoredBusiness {
  id: string;
  name: string;
  shortCode: string;
  tagline: string;
  logoUrl?: string;
  updatedAt?: string;
}

const STORAGE_PREFIX = "nihab_lifeos_v2_";
const PROFILE_KEY = `${STORAGE_PREFIX}profile`;
const BUSINESSES_KEY = `${STORAGE_PREFIX}businesses`;
const MIGRATED_PREFIX = `${STORAGE_PREFIX}cloud_migrated_`;

const COLLECTION_LIMITS: Record<CollectionName | "businesses", number> = {
  transactions: 300,
  networth: 120,
  businesslogs: 200,
  aidecisions: 120,
  businessIdeas: 120,
  ahanaReserve: 200,
  reserves: 60,
  reserveEntries: 300,
  businesses: 60,
};

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

let activeCloudUid: string | null = null;
let cloudUnsubscribes: (() => void)[] = [];
let syncStatus: "local" | "syncing" | "synced" | "error" = "local";
const syncStatusListeners = new Set<(status: typeof syncStatus) => void>();

function setSyncStatus(next: typeof syncStatus) {
  syncStatus = next;
  syncStatusListeners.forEach((fn) => fn(next));
}

export function getSyncStatus(): typeof syncStatus {
  return syncStatus;
}

export function subscribeSyncStatus(fn: (status: typeof syncStatus) => void): () => void {
  fn(syncStatus);
  syncStatusListeners.add(fn);
  return () => {
    syncStatusListeners.delete(fn);
  };
}

function emit(key: string) {
  const subs = listeners.get(key);
  if (subs) {
    subs.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error("Store listener error:", err);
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

/** Ensure Firestore never receives undefined values */
function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const clean: Record<string, any> = {};
  Object.keys(obj).forEach((k) => {
    const val = obj[k];
    if (val === undefined) return;
    if (val !== null && typeof val === "object" && !Array.isArray(val)) {
      clean[k] = stripUndefined(val);
    } else {
      clean[k] = val;
    }
  });
  return clean;
}

/** Sanitize doc ID to match ^[a-zA-Z0-9_\-]+$ (max 128 chars) */
function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, "-").slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

/** Normalize outgoing profile currency to allowed BDT/USD/EUR enum */
function sanitizeCurrency(val?: string): "BDT" | "USD" | "EUR" {
  if (val === "BDT" || val === "USD" || val === "EUR") return val;
  return "USD";
}

function sanitizeCategoryList(list?: string[]): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = String(item || "").trim().slice(0, 64);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
    if (out.length >= 40) break;
  }
  return out;
}

function sortCollection<K extends CollectionName>(
  name: K,
  items: CollectionTypeMap[K][]
): CollectionTypeMap[K][] {
  const list = [...items];
  switch (name) {
    case "transactions":
    case "ahanaReserve":
    case "reserveEntries":
      return (list as { date?: string; createdAt?: string }[]).sort((a, b) => {
        const d = (b.date || "").localeCompare(a.date || "");
        if (d !== 0) return d;
        return (b.createdAt || "").localeCompare(a.createdAt || "");
      }) as CollectionTypeMap[K][];
    case "networth":
    case "businesslogs":
      return (list as { date?: string }[]).sort((a, b) =>
        (b.date || "").localeCompare(a.date || "")
      ) as CollectionTypeMap[K][];
    case "aidecisions":
      return (list as AIDecisionLog[]).sort((a, b) =>
        (b.timestamp || "").localeCompare(a.timestamp || "")
      ) as CollectionTypeMap[K][];
    case "businessIdeas":
    case "reserves":
      return (list as { createdAt?: string }[]).sort((a, b) =>
        (b.createdAt || "").localeCompare(a.createdAt || "")
      ) as CollectionTypeMap[K][];
    default:
      return list;
  }
}

function sanitizeForFirestore<K extends CollectionName>(
  name: K,
  item: CollectionTypeMap[K],
  uid: string
): Record<string, any> {
  const id = sanitizeDocId(item.id);
  const raw: Record<string, any> = {
    ...stripUndefined(item as Record<string, any>),
    id,
    ownerId: uid,
  };

  if (name === "transactions") {
    raw.type = raw.type === "income" ? "income" : "expense";
    raw.amount = Number(raw.amount) || 0;
    if (raw.originalAmount !== undefined) raw.originalAmount = Number(raw.originalAmount) || 0;
    if (raw.originalCurrency !== undefined) raw.originalCurrency = String(raw.originalCurrency).slice(0, 8);
    raw.category = String(raw.category || "General").slice(0, 120);
    if (Array.isArray(raw.tags)) {
      raw.tags = raw.tags.slice(0, 20).map((t: any) => String(t).slice(0, 64));
    }
    if (raw.notes !== undefined) raw.notes = String(raw.notes).slice(0, 2000);
    if (raw.description !== undefined) raw.description = String(raw.description).slice(0, 500);
    raw.date = String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 32);
    raw.createdAt = String(raw.createdAt || new Date().toISOString()).slice(0, 64);
  } else if (name === "networth") {
    raw.date = String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 32);
    raw.netWorth = Number(raw.netWorth) || 0;
    raw.updatedAt = String(raw.updatedAt || new Date().toISOString()).slice(0, 64);
    if (Array.isArray(raw.mobileBankingApps)) {
      raw.mobileBankingApps = raw.mobileBankingApps
        .filter((a: any) => a && typeof a.name === "string" && a.name.trim().length > 0)
        .slice(0, 20)
        .map((a: any, idx: number) => ({
          id: String(a.id || `mfs_${idx}_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || `mfs_${idx}`,
          name: String(a.name).trim().slice(0, 60),
          balance: Number.isFinite(Number(a.balance)) ? Number(a.balance) : 0,
          currency: ["BDT", "USD", "EUR"].includes(String(a.currency || "").toUpperCase())
            ? String(a.currency).toUpperCase()
            : "BDT",
        }));
    }
  } else if (name === "businesslogs") {
    raw.date = String(raw.date || new Date().toISOString().slice(0, 7)).slice(0, 32);
    raw.revenue = Number(raw.revenue) || 0;
    raw.profit = Number(raw.profit) || 0;
    raw.burnRate = Number(raw.burnRate) || 0;
    raw.runway = Number(raw.runway) || 0;
    raw.customers = Number(raw.customers) || 0;
    if (raw.businessId !== undefined) raw.businessId = String(raw.businessId).slice(0, 128);
    if (raw.businessName !== undefined) raw.businessName = String(raw.businessName).slice(0, 120);
    if (raw.businessLogoUrl !== undefined) raw.businessLogoUrl = String(raw.businessLogoUrl).slice(0, 1000);
    if (raw.kpis !== undefined) raw.kpis = String(raw.kpis).slice(0, 2000);
    raw.updatedAt = String(raw.updatedAt || new Date().toISOString()).slice(0, 64);
  } else if (name === "businessIdeas") {
    raw.name = String(raw.name || "Untitled Venture").slice(0, 200);
    const validStatuses = ["idea", "researching", "building", "testing", "launching", "active"];
    raw.status = validStatuses.includes(raw.status) ? raw.status : "idea";
    if (raw.description !== undefined) raw.description = String(raw.description).slice(0, 4000);
    if (raw.notes !== undefined) raw.notes = String(raw.notes).slice(0, 10000);
    if (raw.aiSummary !== undefined) raw.aiSummary = String(raw.aiSummary).slice(0, 20000);
    raw.createdAt = String(raw.createdAt || new Date().toISOString()).slice(0, 64);
    raw.updatedAt = String(raw.updatedAt || new Date().toISOString()).slice(0, 64);
  } else if (name === "aidecisions") {
    raw.question = String(raw.question || "").slice(0, 4000);
    raw.answer = String(raw.answer || "").slice(0, 40000);
    const validTypes = ["query", "cfo_briefing", "what_if", "decision"];
    raw.type = validTypes.includes(raw.type) ? raw.type : "query";
    raw.timestamp = String(raw.timestamp || new Date().toISOString()).slice(0, 64);
  } else if (name === "ahanaReserve") {
    raw.type = raw.type === "withdraw" ? "withdraw" : "deposit";
    raw.amount = Number.isFinite(Number(raw.amount)) ? Number(raw.amount) : 0;
    if (raw.originalAmount !== undefined) {
      raw.originalAmount = Number.isFinite(Number(raw.originalAmount))
        ? Number(raw.originalAmount)
        : 0;
    }
    if (raw.originalCurrency !== undefined) {
      raw.originalCurrency = sanitizeCurrency(raw.originalCurrency);
    }
    raw.category = String(raw.category || "Future & Savings").trim().slice(0, 80) || "Future & Savings";
    raw.location = String(raw.location || "Hand Cash").trim().slice(0, 120) || "Hand Cash";
    if (raw.source !== undefined) raw.source = String(raw.source).trim().slice(0, 120);
    if (raw.notes !== undefined) raw.notes = String(raw.notes).slice(0, 2000);
    raw.date = String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 32);
    raw.createdAt = String(raw.createdAt || new Date().toISOString()).slice(0, 64);
  } else if (name === "reserves") {
    raw.name = String(raw.name || "Untitled Reserve").trim().slice(0, 100) || "Untitled Reserve";
    if (raw.purpose !== undefined) raw.purpose = String(raw.purpose).trim().slice(0, 300);
    if (raw.targetAmount !== undefined) {
      raw.targetAmount = Number.isFinite(Number(raw.targetAmount))
        ? Math.max(0, Number(raw.targetAmount))
        : 0;
    }
    if (raw.targetCurrency !== undefined) {
      raw.targetCurrency = sanitizeCurrency(raw.targetCurrency);
    }
    raw.createdAt = String(raw.createdAt || new Date().toISOString()).slice(0, 64);
    raw.updatedAt = String(raw.updatedAt || new Date().toISOString()).slice(0, 64);
  } else if (name === "reserveEntries") {
    raw.reserveId = sanitizeDocId(String(raw.reserveId || "reserve"));
    raw.type = raw.type === "withdraw" ? "withdraw" : "deposit";
    raw.amount = Number.isFinite(Number(raw.amount)) ? Number(raw.amount) : 0;
    if (raw.originalAmount !== undefined) {
      raw.originalAmount = Number.isFinite(Number(raw.originalAmount))
        ? Number(raw.originalAmount)
        : 0;
    }
    if (raw.originalCurrency !== undefined) {
      raw.originalCurrency = sanitizeCurrency(raw.originalCurrency);
    }
    if (raw.location !== undefined) raw.location = String(raw.location).trim().slice(0, 120);
    if (raw.source !== undefined) raw.source = String(raw.source).trim().slice(0, 120);
    if (raw.notes !== undefined) raw.notes = String(raw.notes).slice(0, 2000);
    raw.date = String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 32);
    raw.createdAt = String(raw.createdAt || new Date().toISOString()).slice(0, 64);
  }

  // Filter strictly to blueprint keys to guarantee rules compliance
  const allowedKeys: Record<CollectionName, string[]> = {
    transactions: [
      "id", "type", "amount", "originalAmount", "originalCurrency",
      "category", "tags", "notes", "description", "date", "createdAt", "ownerId",
    ],
    networth: [
      "id", "date", "cash", "bankAccounts", "mobileBanking", "mobileBankingApps", "investments",
      "crypto", "realEstate", "businessEquity", "receivables", "liabilities",
      "netWorth", "originalCurrencies", "originalAmounts", "updatedAt", "ownerId",
    ],
    businesslogs: [
      "id", "date", "businessId", "businessName", "businessLogoUrl",
      "revenue", "profit", "burnRate", "runway", "customers", "kpis",
      "originalCurrencies", "originalAmounts", "updatedAt", "ownerId",
    ],
    businessIdeas: [
      "id", "name", "description", "mission", "vision", "industry",
      "targetMarket", "targetCustomer", "product", "revenueModel", "pricing",
      "customerSegments", "distributionChannels", "competitiveAdvantages",
      "startupCost", "monthlyExpenses", "revenueForecast", "profitForecast",
      "breakEven", "funding", "notes", "aiSummary", "createdAt", "updatedAt",
      "status", "ownerId",
    ],
    aidecisions: ["id", "question", "answer", "type", "timestamp", "ownerId"],
    ahanaReserve: [
      "id", "type", "amount", "originalAmount", "originalCurrency",
      "category", "location", "source", "notes", "date", "createdAt", "ownerId",
    ],
    reserves: [
      "id", "name", "purpose", "targetAmount", "targetCurrency",
      "createdAt", "updatedAt", "ownerId",
    ],
    reserveEntries: [
      "id", "reserveId", "type", "amount", "originalAmount", "originalCurrency",
      "location", "source", "notes", "date", "createdAt", "ownerId",
    ],
  };

  const filtered: Record<string, any> = {};
  allowedKeys[name].forEach((k) => {
    if (k in raw && raw[k] !== undefined) {
      filtered[k] = raw[k];
    }
  });
  return filtered;
}

function sanitizeBusinessForFirestore(biz: StoredBusiness, uid: string): Record<string, any> {
  const id = sanitizeDocId(biz.id);
  const out: Record<string, any> = {
    id,
    ownerId: uid,
    name: String(biz.name || "Business").slice(0, 120),
    shortCode: String(biz.shortCode || "BZ").slice(0, 8),
  };
  if (biz.tagline !== undefined) out.tagline = String(biz.tagline).slice(0, 160);
  if (biz.logoUrl !== undefined && biz.logoUrl.trim()) out.logoUrl = String(biz.logoUrl).slice(0, 1000);
  out.updatedAt = String(biz.updatedAt || new Date().toISOString()).slice(0, 64);
  return out;
}

function stripOwnerId<T extends Record<string, any>>(data: T): Omit<T, "ownerId"> {
  const copy = { ...data };
  delete (copy as any).ownerId;
  return copy;
}

/** One-time safe migration: uploads existing local browser records to Firestore if missing in cloud */
async function migrateLocalDataOnce(uid: string, email: string): Promise<void> {
  if (typeof window === "undefined") return;
  const flagKey = `${MIGRATED_PREFIX}${uid}`;
  if (window.localStorage.getItem(flagKey) === "done") return;

  try {
    // 1. Profile doc
    const profileRef = doc(db, "users", uid);
    const profileSnap = await getDoc(profileRef);
    const localProf = getLocalProfile();
    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        ownerId: uid,
        email: email.slice(0, 200),
        monthlyBudget: Number(localProf.monthlyBudget) || 0,
        weeklyBudget: Number(localProf.weeklyBudget) || 0,
        primaryCurrency: sanitizeCurrency(localProf.primaryCurrency),
        inputCurrency: sanitizeCurrency(localProf.inputCurrency),
        customIncomeCategories: sanitizeCategoryList(localProf.customIncomeCategories),
        customExpenseCategories: sanitizeCategoryList(localProf.customExpenseCategories),
        customReserveCategories: sanitizeCategoryList(localProf.customReserveCategories),
        createdAt: (localProf.createdAt || new Date().toISOString()).slice(0, 64),
        updatedAt: new Date().toISOString(),
      });
    }

    // 2. Collections (only upload if cloud collection is empty)
    const names: CollectionName[] = [
      "transactions",
      "networth",
      "businesslogs",
      "businessIdeas",
      "aidecisions",
      "ahanaReserve",
      "reserves",
      "reserveEntries",
    ];
    for (const name of names) {
      const localItems = getCollection(name);
      if (localItems.length === 0) continue;
      const colRef = collection(db, "users", uid, name);
      const q = query(colRef, where("ownerId", "==", uid), limit(1));
      const snap = await getDocs(q);
      if (snap.empty) {
        const batch = writeBatch(db);
        localItems.slice(0, 100).forEach((item) => {
          const payload = sanitizeForFirestore(name, item, uid);
          batch.set(doc(db, "users", uid, name, payload.id), payload);
        });
        await batch.commit();
      }
    }

    // 3. Businesses registry
    const localBiz = getStoredBusinesses();
    if (localBiz && localBiz.length > 0) {
      const bizColRef = collection(db, "users", uid, "businesses");
      const snap = await getDocs(query(bizColRef, where("ownerId", "==", uid), limit(1)));
      if (snap.empty) {
        const batch = writeBatch(db);
        localBiz.slice(0, 50).forEach((biz) => {
          const payload = sanitizeBusinessForFirestore(biz, uid);
          batch.set(doc(db, "users", uid, "businesses", payload.id), payload);
        });
        await batch.commit();
      }
    }

    window.localStorage.setItem(flagKey, "done");
  } catch (err) {
    console.warn("One-time local migration note:", err);
  }
}

export function enableCloudSync(uid: string, email: string): void {
  if (!uid || !isAuthorizedUser(auth.currentUser)) return;
  if (activeCloudUid === uid && cloudUnsubscribes.length > 0) return;

  disableCloudSync();
  activeCloudUid = uid;
  setSyncStatus("syncing");

  void migrateLocalDataOnce(uid, email);

  // Real-time Profile listener
  const profilePath = `users/${uid}`;
  const unsubProfile = onSnapshot(
    doc(db, "users", uid),
    (snapshot) => {
      if (snapshot.exists()) {
        const data = stripOwnerId(snapshot.data() as Record<string, any>);
        writeRaw(PROFILE_KEY, {
          ...DEFAULT_PROFILE,
          ...data,
          uid,
          email: data.email || email,
        });
      }
      setSyncStatus("synced");
    },
    (error) => {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.GET, profilePath);
    }
  );
  cloudUnsubscribes.push(unsubProfile);

  // Real-time Collection listeners (all bounded with limit() and scoped by ownerId)
  const names: CollectionName[] = [
    "transactions",
    "networth",
    "businesslogs",
    "businessIdeas",
    "aidecisions",
    "ahanaReserve",
    "reserves",
    "reserveEntries",
  ];
  names.forEach((name) => {
    const colPath = `users/${uid}/${name}`;
    const q = query(
      collection(db, "users", uid, name),
      where("ownerId", "==", uid),
      limit(COLLECTION_LIMITS[name])
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) =>
          stripOwnerId(d.data() as Record<string, any>)
        ) as CollectionTypeMap[typeof name][];
        writeRaw(`${STORAGE_PREFIX}${name}`, sortCollection(name, items));
        setSyncStatus("synced");
      },
      (error) => {
        setSyncStatus("error");
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    );
    cloudUnsubscribes.push(unsub);
  });

  // Real-time Businesses listener
  const bizPath = `users/${uid}/businesses`;
  const bizQuery = query(
    collection(db, "users", uid, "businesses"),
    where("ownerId", "==", uid),
    limit(COLLECTION_LIMITS.businesses)
  );
  const unsubBiz = onSnapshot(
    bizQuery,
    (snapshot) => {
      if (!snapshot.empty) {
        const items = snapshot.docs.map(
          (d) => stripOwnerId(d.data() as Record<string, any>) as StoredBusiness
        );
        writeRaw(BUSINESSES_KEY, items);
      }
      setSyncStatus("synced");
    },
    (error) => {
      setSyncStatus("error");
      handleFirestoreError(error, OperationType.LIST, bizPath);
    }
  );
  cloudUnsubscribes.push(unsubBiz);
}

export function disableCloudSync(): void {
  cloudUnsubscribes.forEach((unsub) => {
    try {
      unsub();
    } catch {
      // ignore cleanup issues
    }
  });
  cloudUnsubscribes = [];
  activeCloudUid = null;
  setSyncStatus("local");
}

function getReadyCloudUid(): string | null {
  if (!activeCloudUid || !auth.currentUser || !isAuthorizedUser(auth.currentUser)) {
    return null;
  }
  return activeCloudUid;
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
  const safeItem = {
    ...item,
    id: sanitizeDocId(item.id),
  } as CollectionTypeMap[K];

  const existing = getCollection(name);
  const idx = existing.findIndex((entry) => entry.id === safeItem.id);
  const updated =
    idx >= 0
      ? existing.map((entry, i) => (i === idx ? safeItem : entry))
      : [safeItem, ...existing];
  writeRaw(key, sortCollection(name, updated));

  const uid = getReadyCloudUid();
  if (uid) {
    const path = `users/${uid}/${name}/${safeItem.id}`;
    const payload = sanitizeForFirestore(name, safeItem, uid);
    setSyncStatus("syncing");
    void setDoc(doc(db, "users", uid, name, safeItem.id), payload)
      .then(() => setSyncStatus("synced"))
      .catch((error) => {
        setSyncStatus("error");
        handleFirestoreError(error, OperationType.WRITE, path);
      });
  }
}

export function patchCollectionItem<K extends CollectionName>(
  name: K,
  id: string,
  partial: Partial<CollectionTypeMap[K]>
): void {
  const key = `${STORAGE_PREFIX}${name}`;
  const existing = getCollection(name);
  const target = existing.find((entry) => entry.id === id);
  if (!target) return;

  const merged = { ...target, ...partial } as CollectionTypeMap[K];
  const updated = existing.map((entry) => (entry.id === id ? merged : entry));
  writeRaw(key, sortCollection(name, updated));

  const uid = getReadyCloudUid();
  if (uid) {
    const safeId = sanitizeDocId(id);
    const path = `users/${uid}/${name}/${safeId}`;
    const payload = sanitizeForFirestore(name, merged, uid);
    setSyncStatus("syncing");
    void setDoc(doc(db, "users", uid, name, safeId), payload)
      .then(() => setSyncStatus("synced"))
      .catch((error) => {
        setSyncStatus("error");
        handleFirestoreError(error, OperationType.UPDATE, path);
      });
  }
}

export function deleteCollectionItem<K extends CollectionName>(
  name: K,
  id: string
): void {
  const key = `${STORAGE_PREFIX}${name}`;
  const existing = getCollection(name);
  const updated = existing.filter((entry) => entry.id !== id);
  writeRaw(key, updated);

  const uid = getReadyCloudUid();
  if (uid) {
    const safeId = sanitizeDocId(id);
    const path = `users/${uid}/${name}/${safeId}`;
    setSyncStatus("syncing");
    void deleteDoc(doc(db, "users", uid, name, safeId))
      .then(() => setSyncStatus("synced"))
      .catch((error) => {
        setSyncStatus("error");
        handleFirestoreError(error, OperationType.DELETE, path);
      });
  }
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
  const uid = getReadyCloudUid();
  const next: UserProfile = {
    ...current,
    ...patch,
    uid: uid || "local",
    email: auth.currentUser?.email || patch.email || current.email || "",
  };
  writeRaw(PROFILE_KEY, next);

  if (uid) {
    const path = `users/${uid}`;
    const payload = {
      uid,
      ownerId: uid,
      email: String(next.email || "").slice(0, 200),
      monthlyBudget: Number(next.monthlyBudget) || 0,
      weeklyBudget: Number(next.weeklyBudget) || 0,
      primaryCurrency: sanitizeCurrency(next.primaryCurrency),
      inputCurrency: sanitizeCurrency(next.inputCurrency),
      customIncomeCategories: sanitizeCategoryList(next.customIncomeCategories),
      customExpenseCategories: sanitizeCategoryList(next.customExpenseCategories),
      customReserveCategories: sanitizeCategoryList(next.customReserveCategories),
      createdAt: String(next.createdAt || new Date().toISOString()).slice(0, 64),
      updatedAt: new Date().toISOString(),
    };
    setSyncStatus("syncing");
    void setDoc(doc(db, "users", uid), payload)
      .then(() => setSyncStatus("synced"))
      .catch((error) => {
        setSyncStatus("error");
        handleFirestoreError(error, OperationType.WRITE, path);
      });
  }

  return next;
}

export function subscribeLocalProfile(callback: (profile: UserProfile) => void): () => void {
  callback(getLocalProfile());
  return subscribeKey(PROFILE_KEY, () => {
    callback(getLocalProfile());
  });
}

export function getStoredBusinesses(): StoredBusiness[] | null {
  const raw = readRaw<StoredBusiness[] | null>(BUSINESSES_KEY, null);
  return Array.isArray(raw) ? raw : null;
}

export function saveStoredBusinesses(items: StoredBusiness[]): void {
  const previous = getStoredBusinesses() || [];
  writeRaw(BUSINESSES_KEY, items);

  const uid = getReadyCloudUid();
  if (uid) {
    const batch = writeBatch(db);
    const nextIds = new Set(items.map((b) => sanitizeDocId(b.id)));
    items.forEach((biz) => {
      const payload = sanitizeBusinessForFirestore(biz, uid);
      batch.set(doc(db, "users", uid, "businesses", payload.id), payload);
    });
    previous.forEach((oldBiz) => {
      const oldId = sanitizeDocId(oldBiz.id);
      if (!nextIds.has(oldId)) {
        batch.delete(doc(db, "users", uid, "businesses", oldId));
      }
    });
    setSyncStatus("syncing");
    void batch
      .commit()
      .then(() => setSyncStatus("synced"))
      .catch((error) => {
        setSyncStatus("error");
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/businesses`);
      });
  }
}

export function subscribeStoredBusinesses(
  callback: (items: StoredBusiness[] | null) => void
): () => void {
  callback(getStoredBusinesses());
  return subscribeKey(BUSINESSES_KEY, () => {
    callback(getStoredBusinesses());
  });
}

export function syncBusinessMetaInLogs(businessId: string, name: string, logoUrl?: string): void {
  const key = `${STORAGE_PREFIX}businesslogs`;
  const existing = getCollection("businesslogs");
  const changedLogs: BusinessLog[] = [];
  const updated = existing.map((log) => {
    if (log.businessId === businessId) {
      const nextLog = {
        ...log,
        businessName: name,
        businessLogoUrl: logoUrl,
      };
      changedLogs.push(nextLog);
      return nextLog;
    }
    return log;
  });
  if (changedLogs.length > 0) {
    writeRaw(key, sortCollection("businesslogs", updated));
    const uid = getReadyCloudUid();
    if (uid) {
      const batch = writeBatch(db);
      changedLogs.slice(0, 100).forEach((log) => {
        const payload = sanitizeForFirestore("businesslogs", log, uid);
        batch.set(doc(db, "users", uid, "businesslogs", payload.id), payload);
      });
      setSyncStatus("syncing");
      void batch
        .commit()
        .then(() => setSyncStatus("synced"))
        .catch((error) => {
          setSyncStatus("error");
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/businesslogs`);
        });
    }
  }
}

export function exportLocalSnapshot(): string {
  const snapshot = {
    exportedAt: new Date().toISOString(),
    profile: getLocalProfile(),
    businesses: getStoredBusinesses() || [],
    transactions: getCollection("transactions"),
    networth: getCollection("networth"),
    businesslogs: getCollection("businesslogs"),
    aidecisions: getCollection("aidecisions"),
    businessIdeas: getCollection("businessIdeas"),
    ahanaReserve: getCollection("ahanaReserve"),
    reserves: getCollection("reserves"),
    reserveEntries: getCollection("reserveEntries"),
  };
  return JSON.stringify(snapshot, null, 2);
}

export function clearAllLocalData(): void {
  const uid = getReadyCloudUid();
  const names: CollectionName[] = [
    "transactions",
    "networth",
    "businesslogs",
    "aidecisions",
    "businessIdeas",
    "ahanaReserve",
    "reserves",
    "reserveEntries",
  ];

  if (uid) {
    const batch = writeBatch(db);
    names.forEach((name) => {
      getCollection(name).slice(0, 80).forEach((entry) => {
        batch.delete(doc(db, "users", uid, name, sanitizeDocId(entry.id)));
      });
    });
    (getStoredBusinesses() || []).slice(0, 40).forEach((biz) => {
      batch.delete(doc(db, "users", uid, "businesses", sanitizeDocId(biz.id)));
    });
    void batch.commit().catch((error) => {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    });
  }

  names.forEach((name) => {
    writeRaw(`${STORAGE_PREFIX}${name}`, []);
  });
  writeRaw(BUSINESSES_KEY, null);
  writeRaw(PROFILE_KEY, {
    ...DEFAULT_PROFILE,
    createdAt: new Date().toISOString(),
  });
}
