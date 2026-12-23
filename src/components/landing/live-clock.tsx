"use client";

import { useEffect, useState } from "react";

/** Current time, refreshed every 30 s. Null on the server and in the first render, so hydration matches. */
function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function days(n: number): string {
  if (n === 1) return "1 deň";
  return n >= 2 && n <= 4 ? `${n} dni` : `${n} dní`;
}

/** "10 h 05 min", or whole days when more than two are left. */
export function formatLeft(ms: number): string {
  if (ms <= 0) return "0 min";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 48) return days(Math.floor(h / 24));
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

/** Time left until `to`. Before the first client render it shows `fallback` (a date), never a wrong number. */
export function TimeLeft({ to, fallback }: { to: string; fallback: string }) {
  const now = useNow();
  return <>{now === null ? fallback : formatLeft(new Date(to).getTime() - now)}</>;
}

/** How far along the hackathon is: a thin line under the time left. Empty until the client knows the time. */
export function ProgressLine({ from, to }: { from: string; to: string }) {
  const now = useNow();
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  const pct = now === null ? 0 : Math.min(1, Math.max(0, (now - start) / (end - start)));
  return (
    <div className="mt-4">
      <div
        role="progressbar"
        aria-label="Uplynulý čas hackathonu"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct * 100)}
        className="h-[3px] w-full overflow-hidden rounded-full bg-border"
      >
        <div className="lp-bar h-full rounded-full bg-foreground" style={{ width: `${pct * 100}%` }} />
      </div>
      {now !== null && <p className="mt-2 text-[13px] text-muted-foreground">Za nami {Math.round(pct * 100)} %</p>}
    </div>
  );
}
