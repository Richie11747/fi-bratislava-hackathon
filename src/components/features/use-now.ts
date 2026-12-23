"use client";

import { useCallback, useSyncExternalStore } from "react";

/** One shared clock per interval: every component on the page ticks together, with one timer. */
type Clock = { now: number; listeners: Set<() => void>; timer?: ReturnType<typeof setInterval> };
const clocks = new Map<number, Clock>();

function clockFor(intervalMs: number): Clock {
  let clock = clocks.get(intervalMs);
  if (!clock) {
    clock = { now: Date.now(), listeners: new Set() };
    clocks.set(intervalMs, clock);
  }
  return clock;
}

function subscribe(intervalMs: number, listener: () => void) {
  const clock = clockFor(intervalMs);
  if (clock.listeners.size === 0) {
    clock.now = Date.now();
    clock.timer = setInterval(() => {
      clock.now = Date.now();
      clock.listeners.forEach((l) => l());
    }, intervalMs);
  }
  clock.listeners.add(listener);
  return () => {
    clock.listeners.delete(listener);
    if (clock.listeners.size === 0) clearInterval(clock.timer);
  };
}

/** Current time, ticking every `intervalMs`. Null on the server and during hydration, so both HTMLs match. */
export function useNow(intervalMs = 1000): number | null {
  // stable per interval: a new function each render would resubscribe, restart the clock and render again, forever
  const subscribeToClock = useCallback((listener: () => void) => subscribe(intervalMs, listener), [intervalMs]);
  const readClock = useCallback(() => clockFor(intervalMs).now, [intervalMs]);
  return useSyncExternalStore(subscribeToClock, readClock, serverSnapshot);
}

const serverSnapshot = () => null;

export const pad2 = (n: number) => String(n).padStart(2, "0");

export function splitDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    totalHours: Math.floor(s / 3600),
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

/** 0 → 1 as `now` moves from `from` to `to`. */
export function progressBetween(now: number, from: number, to: number): number {
  if (to <= from) return 1;
  return Math.min(1, Math.max(0, (now - from) / (to - from)));
}
