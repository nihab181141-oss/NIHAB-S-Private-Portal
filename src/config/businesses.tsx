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

interface BusinessLogoBadgeProps {
  business?: BusinessDefinition;
  fallbackName?: string;
  fallbackLogoUrl?: string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
  className?: string;
}

/**
 * Renders the business logo image when `logoUrl` is supplied and loads cleanly,
 * otherwise displays a crisp typographic text-mark placeholder.
 */
export function BusinessLogoBadge({
  business,
  fallbackName,
  fallbackLogoUrl,
  size = "md",
  active = false,
  className = "",
}: BusinessLogoBadgeProps) {
  const effectiveLogo = business?.logoUrl || fallbackLogoUrl;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [effectiveLogo]);

  const label =
    business?.shortCode ||
    (fallbackName ? generateShortCode(fallbackName) : "BZ");
  const name = business?.name || fallbackName || "Business";

  const sizeClasses =
    size === "sm"
      ? "h-8 w-8 min-w-[32px] rounded-[10px] text-[10px]"
      : size === "lg"
      ? "h-12 w-12 min-w-[48px] rounded-[14px] text-[13px]"
      : "h-10 w-10 min-w-[40px] rounded-[12px] text-[11px]";

  if (effectiveLogo && !imgFailed) {
    return (
      <div
        className={`${sizeClasses} overflow-hidden flex items-center justify-center shrink-0 bg-card ring-1 ring-black/8 ${className}`}
        title={name}
      >
        <img
          src={effectiveLogo}
          alt={`${name} logo`}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-0.5"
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
