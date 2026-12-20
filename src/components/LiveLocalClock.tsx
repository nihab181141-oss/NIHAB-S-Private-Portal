/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";

interface LiveLocalClockProps {
  prefix?: string;
  className?: string;
}

function formatZoneCity(timeZone: string): string {
  if (!timeZone) return "";
  const parts = timeZone.split("/");
  const city = parts[parts.length - 1] || timeZone;
  return city.replace(/_/g, " ");
}

function formatClockSnapshot(now: Date, timeZone: string) {
  const datePart = new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);

  const timePart = new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);

  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(now);
  const tzOffset = tzParts.find((p) => p.type === "timeZoneName")?.value || "";
  const city = formatZoneCity(timeZone);

  return {
    datePart,
    timePart,
    tzLabel: city ? `${city}${tzOffset ? ` · ${tzOffset}` : ""}` : tzOffset,
  };
}

/**
 * Displays the live present date (weekday, month, day, year),
 * ticking time (hour, minute, second), and automatically syncs
 * to the device's current local timezone wherever the user travels.
 */
export default function LiveLocalClock({ prefix, className = "" }: LiveLocalClockProps) {
  const readSnapshot = () => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    return formatClockSnapshot(new Date(), timeZone);
  };

  const [snapshot, setSnapshot] = useState(readSnapshot);

  useEffect(() => {
    const tick = () => {
      setSnapshot(readSnapshot());
    };

    // Align first update tightly to the wall-clock second boundary
    const interval = window.setInterval(tick, 1000);
    const handleResync = () => tick();

    window.addEventListener("focus", handleResync);
    window.addEventListener("online", handleResync);
    document.addEventListener("visibilitychange", handleResync);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", handleResync);
      window.removeEventListener("online", handleResync);
      document.removeEventListener("visibilitychange", handleResync);
    };
  }, []);

  return (
    <div
      className={`text-[12px] text-ink-secondary font-medium flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug ${className}`}
      aria-live="off"
    >
      {prefix && (
        <>
          <span className="truncate">{prefix}</span>
          <span aria-hidden="true" className="text-ink-muted">·</span>
        </>
      )}
      <span className="tabular-nums whitespace-nowrap">{snapshot.datePart}</span>
      <span aria-hidden="true" className="text-ink-muted">·</span>
      <span className="font-mono text-[11.5px] font-semibold text-ink tabular-nums whitespace-nowrap tracking-[-0.01em]">
        {snapshot.timePart}
      </span>
      {snapshot.tzLabel && (
        <>
          <span aria-hidden="true" className="text-ink-muted hidden min-[420px]:inline">·</span>
          <span className="text-[11px] font-medium text-ink-muted whitespace-nowrap">
            {snapshot.tzLabel}
          </span>
        </>
      )}
    </div>
  );
}
