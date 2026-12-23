"use client";

import { cn } from "@/lib/utils";
import { pad2, splitDuration, useNow } from "./use-now";

/** Inline countdown "HH:MM:SS" (hours may exceed 24), e.g. in the app bar. */
export function CountdownText({ target, className }: { target: string; className?: string }) {
  const now = useNow();
  if (now === null) return <span className={cn("tabular-nums", className)}>--:--:--</span>;
  const t = splitDuration(new Date(target).getTime() - now);
  return <span className={cn("tabular-nums", className)}>{`${pad2(t.totalHours)}:${pad2(t.m)}:${pad2(t.s)}`}</span>;
}

/** Block countdown: four mono cells separated by lines (no rounded tiles). */
export function Countdown({ target, label, className }: { target: string; label: string; className?: string }) {
  const now = useNow();
  const t = splitDuration(now === null ? 0 : new Date(target).getTime() - now);
  const cells: [string, number][] = [
    ["dní", t.d],
    ["hod", t.h],
    ["min", t.m],
    ["sek", t.s],
  ];
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <p className="type-label text-muted-foreground">{label}</p>
      <div role="timer" aria-label={label} className="flex border-t border-border">
        {cells.map(([unit, value]) => (
          <div
            key={unit}
            className="flex min-w-18 flex-col gap-1 border-r border-border py-3 pr-4 pl-1 last:border-r-0"
          >
            <span className="type-display text-h3 tabular-nums">{now === null ? "--" : pad2(value)}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
