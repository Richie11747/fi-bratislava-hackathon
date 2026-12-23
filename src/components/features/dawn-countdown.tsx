"use client";

import { DawnRing } from "@/components/brand/dawn";
import { dayWord } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pad2, progressBetween, splitDuration, useNow } from "./use-now";

/**
 * The "dawn = time" motif: light runs around the planet's rim as the target approaches.
 * mode "days": big DD, "dni HH:MM:SS" and the label. mode "hours": big HH:MM + seconds (lobby).
 */
export function DawnCountdown({
  target,
  from,
  label,
  description,
  mode = "days",
  className,
}: {
  /** ISO time it counts down to; null shows an idle rim with the label. */
  target: string | null;
  /** ISO time the light starts to move (e.g. registration opening). */
  from?: string | null;
  label: string;
  /** Accessible description of the graphic. */
  description: string;
  mode?: "days" | "hours";
  className?: string;
}) {
  const now = useNow();
  const targetMs = target ? new Date(target).getTime() : null;
  const left = now === null || targetMs === null ? null : targetMs - now;
  const t = splitDuration(left ?? 0);
  const progress =
    targetMs === null ? 0.35 : now === null ? 0 : progressBetween(now, new Date(from ?? target!).getTime(), targetMs);

  return (
    <div className={cn("@container relative aspect-square w-full", className)}>
      <div role="img" aria-label={description} className="absolute inset-0">
        <DawnRing lit={0.02 + 0.98 * progress} className="size-full" />
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
        {targetMs === null ? (
          <span className="type-display text-[9cqw] leading-none">{label}</span>
        ) : mode === "days" ? (
          <>
            <span className="type-display text-[25cqw] leading-[0.85]">{left === null ? "--" : pad2(t.d)}</span>
            <span className="mt-[2.5cqw] text-[clamp(12px,4.6cqw,20px)] font-medium text-ember tabular-nums">
              {left === null ? "--:--:--" : `${dayWord(t.d)} ${pad2(t.h)}:${pad2(t.m)}:${pad2(t.s)}`}
            </span>
            <span className="mt-[1.8cqw] max-w-[46cqw] text-[clamp(10px,2.9cqw,13px)] leading-tight font-semibold">
              {label}
            </span>
          </>
        ) : (
          <>
            <span className="type-display text-[17cqw] leading-[0.85]">
              {left === null ? "--:--" : `${pad2(t.totalHours)}:${pad2(t.m)}`}
            </span>
            <span className="mt-[3cqw] text-[clamp(12px,6cqw,18px)] font-semibold text-ember tabular-nums">
              {left === null ? "--" : `${pad2(t.s)} s`}
            </span>
            <span className="sr-only">{label}</span>
          </>
        )}
      </div>
    </div>
  );
}
