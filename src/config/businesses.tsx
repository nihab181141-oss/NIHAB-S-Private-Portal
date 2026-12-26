/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  getStoredBusinesses,
  saveStoredBusinesses,
  subscribeStoredBusinesses,
  syncBusinessMetaInLogs,
  StoredBusiness,
} from "../services/localStore";

export type BusinessDefinition = StoredBusiness;

export const DEFAULT_BUSINESSES: BusinessDefinition[] = [
  {
    id: "floraxen-labs",
    name: "Floraxen Labs",
    shortCode: "FL",
    tagline: "Logo pending",
    logoUrl: undefined,
  },
  {
    id: "the-last-bench",
    name: "The Last Bench",
    shortCode: "TLB",
    tagline: "Logo pending",
    logoUrl: undefined,
  },
];

export const DEFAULT_BUSINESS_ID = DEFAULT_BUSINESSES[0].id;

export function generateShortCode(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "BZ";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function slugifyBusinessId(name: string, existingIds: string[]): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "business";
  let candidate = base;
  let counter = 2;
  while (existingIds.includes(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function getBusinesses(): BusinessDefinition[] {
  const stored = getStoredBusinesses();
  if (stored && stored.length > 0) return stored;
  return DEFAULT_BUSINESSES;
}

export function subscribeBusinesses(
  callback: (businesses: BusinessDefinition[]) => void
): () => void {
  return subscribeStoredBusinesses((stored) => {
    callback(stored && stored.length > 0 ? stored : DEFAULT_BUSINESSES);
  });
}

export function upsertBusiness(input: {
  id?: string;
  name: string;
  shortCode?: string;
  tagline?: string;
  logoUrl?: string;
}): BusinessDefinition {
  const current = getBusinesses();
  const cleanName = input.name.trim();
  const cleanLogo = input.logoUrl?.trim() || undefined;
  const cleanShortCode =
    input.shortCode?.trim().toUpperCase().slice(0, 4) || generateShortCode(cleanName);
  const cleanTagline = input.tagline?.trim() || (cleanLogo ? "Brand active" : "Logo pending");

  if (input.id) {
    const existing = current.find((b) => b.id === input.id);
    const updatedBiz: BusinessDefinition = {
      id: input.id,
      name: cleanName,
      shortCode: cleanShortCode,
      tagline: cleanTagline,
      logoUrl: cleanLogo,
      updatedAt: new Date().toISOString(),
    };
    const nextList = existing
      ? current.map((b) => (b.id === input.id ? updatedBiz : b))
      : [...current, updatedBiz];
    saveStoredBusinesses(nextList);
    syncBusinessMetaInLogs(updatedBiz.id, updatedBiz.name, updatedBiz.logoUrl);
    return updatedBiz;
  }

  const newBiz: BusinessDefinition = {
    id: slugifyBusinessId(
      cleanName,
      current.map((b) => b.id)
    ),
    name: cleanName,
    shortCode: cleanShortCode,
    tagline: cleanTagline,
    logoUrl: cleanLogo,
    updatedAt: new Date().toISOString(),
  };
  saveStoredBusinesses([...current, newBiz]);
  return newBiz;
}

export function removeBusiness(businessId: string): BusinessDefinition[] {
  const current = getBusinesses();
  const next = current.filter((b) => b.id !== businessId);
  saveStoredBusinesses(next);
  return next;
}

export function getBusinessById(
  id?: string,
  list?: BusinessDefinition[]
): BusinessDefinition | undefined {
  if (!id) return undefined;
  const pool = list || getBusinesses();
  return pool.find((b) => b.id === id);
}

export function resolveBusinessName(
  businessId?: string,
  businessName?: string,
  list?: BusinessDefinition[]
): string {
  const match = getBusinessById(businessId, list);
  if (match) return match.name;
  if (businessName && businessName.trim()) return businessName.trim();
  return "Unassigned";
}

/**
 * Resolves a pasted PostImage share link (postimg.cc/...) or direct HTTPS image link
 * into a direct renderable image URL.
 */
export async function resolvePostImageUrl(rawInput: string): Promise<string> {
  const trimmed = rawInput.trim();
  if (!trimmed) return "";

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Please enter a valid URL starting with https://");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Please use an HTTPS link.");
  }

  // Fast path: already a direct i.postimg.cc URL or direct image file
  if (
    parsed.hostname === "i.postimg.cc" ||
    /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(parsed.pathname)
  ) {
    return parsed.toString();
  }

  // Resolve postimg.cc page links via our backend endpoint
  if (parsed.hostname === "postimg.cc" || parsed.hostname === "www.postimg.cc") {
    const res = await fetch("/api/utils/resolve-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: parsed.toString() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.directUrl) {
      throw new Error(
        data.error || "Could not extract the image from that PostImage link. Try the direct link (i.postimg.cc)."
      );
    }
    return data.directUrl as string;
  }

  return parsed.toString();
}

export type LogoBgMode = "auto" | "light" | "dark";
export type LogoFitMode = "auto" | "contain" | "cover";

interface LogoStylePref {
  bg?: LogoBgMode;
  fit?: LogoFitMode;
}

const LOGO_STYLE_KEY = "nihab_business_logo_styles_v1";
const logoStyleListeners = new Set<() => void>();

export function getBusinessLogoStyle(businessId?: string): { bg: LogoBgMode; fit: LogoFitMode } {
  if (!businessId || typeof window === "undefined") return { bg: "auto", fit: "auto" };
  try {
    const raw = localStorage.getItem(LOGO_STYLE_KEY);
    if (!raw) return { bg: "auto", fit: "auto" };
    const map = JSON.parse(raw) as Record<string, LogoStylePref>;
    const pref = map[businessId];
    return {
      bg: pref?.bg === "light" || pref?.bg === "dark" ? pref.bg : "auto",
      fit: pref?.fit === "cover" || pref?.fit === "contain" ? pref.fit : "auto",
    };
  } catch {
    return { bg: "auto", fit: "auto" };
  }
}

export function setBusinessLogoStyle(
  businessId: string,
  pref: Partial<{ bg: LogoBgMode; fit: LogoFitMode }>
): void {
  if (!businessId || typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(LOGO_STYLE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, LogoStylePref>) : {};
    map[businessId] = {
      ...getBusinessLogoStyle(businessId),
      ...pref,
    };
    localStorage.setItem(LOGO_STYLE_KEY, JSON.stringify(map));
    logoStyleListeners.forEach((cb) => cb());
  } catch {
    // ignore storage errors
  }
}

interface BusinessLogoBadgeProps {
  business?: BusinessDefinition;
  fallbackName?: string;
  fallbackLogoUrl?: string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
  className?: string;
  bgOverride?: LogoBgMode;
  fitOverride?: LogoFitMode;
}

/**
 * Renders the business logo image when `logoUrl` is supplied and loads cleanly,
 * automatically adjusting width for wordmarks and applying a balanced contrast backing
 * so white, dark, and colored logos remain clearly visible.
 */
export function BusinessLogoBadge({
  business,
  fallbackName,
  fallbackLogoUrl,
  size = "md",
  active = false,
  className = "",
  bgOverride,
  fitOverride,
}: BusinessLogoBadgeProps) {
  const effectiveLogo = business?.logoUrl || fallbackLogoUrl;
  const bizId = business?.id;
  const [imgFailed, setImgFailed] = useState(false);
  const [aspectKind, setAspectKind] = useState<"square" | "wide" | "tall">("square");
  const [storedPref, setStoredPref] = useState<{ bg: LogoBgMode; fit: LogoFitMode }>(() =>
    getBusinessLogoStyle(bizId)
  );

  useEffect(() => {
    setStoredPref(getBusinessLogoStyle(bizId));
    const sync = () => setStoredPref(getBusinessLogoStyle(bizId));
    logoStyleListeners.add(sync);
    return () => {
      logoStyleListeners.delete(sync);
    };
  }, [bizId]);

  useEffect(() => {
    setImgFailed(false);
    setAspectKind("square");
  }, [effectiveLogo]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    if (ratio > 1.35) setAspectKind("wide");
    else if (ratio < 0.72) setAspectKind("tall");
    else setAspectKind("square");
  };

  const label =
    business?.shortCode ||
    (fallbackName ? generateShortCode(fallbackName) : "BZ");
  const name = business?.name || fallbackName || "Business";

  const activeBg: LogoBgMode = bgOverride ?? storedPref.bg;
  const activeFit: LogoFitMode = fitOverride ?? storedPref.fit;

  const isWide = aspectKind === "wide" && activeFit !== "cover";

  const sizeClasses =
    size === "sm"
      ? isWide
        ? "h-9 w-[66px] min-w-[66px] rounded-[11px] text-[10.5px]"
        : "h-9 w-9 min-w-[36px] rounded-[11px] text-[10.5px]"
      : size === "lg"
      ? isWide
        ? "h-14 w-[108px] min-w-[108px] rounded-[16px] text-[14px]"
        : "h-14 w-14 min-w-[56px] rounded-[16px] text-[14px]"
      : isWide
      ? "h-12 w-[88px] min-w-[88px] rounded-[14px] text-[12px]"
      : "h-12 w-12 min-w-[48px] rounded-[14px] text-[12px]";

  // Balanced neutral mid-tone guarantees both pure white and pure dark transparent PNGs stay visible
  const bgClass =
    activeBg === "light"
      ? "bg-white"
      : activeBg === "dark"
      ? "bg-[#121715]"
      : "bg-[#5e6e68]";

  const imgFitClass =
    activeFit === "cover"
      ? "w-full h-full object-cover object-center block"
      : "w-full h-full object-contain object-center p-1 block";

  if (effectiveLogo && !imgFailed) {
    return (
      <div
        className={`${sizeClasses} overflow-hidden flex items-center justify-center shrink-0 ${bgClass} ring-1 ${
          active ? "ring-white/30" : "ring-black/12 dark:ring-white/18"
        } shadow-xs transition-all ${className}`}
        title={name}
      >
        <img
          src={effectiveLogo}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          onLoad={handleImageLoad}
          onError={() => setImgFailed(true)}
          className={imgFitClass}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} inline-flex items-center justify-center font-bold tracking-[0.06em] uppercase shrink-0 transition-colors px-1.5 ${
        active ? "bg-card text-ink" : "bg-ink text-card"
      } ${className}`}
      title={`${name} (text logo placeholder)`}
    >
      {label}
    </div>
  );
}
