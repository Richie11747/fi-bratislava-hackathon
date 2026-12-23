import { useId } from "react";
import { cn } from "@/lib/utils";

/** The mark: the sun coming up behind a planet's rim. Also src/app/icon.svg: change both. */
export function SunMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={className}>
      <defs>
        <radialGradient id={`${id}g`} cx="50" cy="56" r="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--spark)" stopOpacity="0.75" />
          <stop offset="1" stopColor="var(--spark)" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}c`}>
          <path d="M0 0H100V72Q50 48 0 72Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <circle cx="50" cy="56" r="46" fill={`url(#${id}g)`} />
        <circle cx="50" cy="58" r="17" fill="var(--spark)" />
      </g>
      <path d="M0 72Q50 48 100 72" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </svg>
  );
}

const R = 47;

/** A planet seen from above its night side: light runs around the rim as `lit` goes from 0 to 1. */
export function DawnRing({ lit, className }: { lit: number; className?: string }) {
  const id = useId();
  const part = Math.max(0, Math.min(1, lit));
  const angle = part * 2 * Math.PI - Math.PI / 2;
  // rounded, so the server and the browser print the same number
  const x = (50 + R * Math.cos(angle)).toFixed(2);
  const y = (50 + R * Math.sin(angle)).toFixed(2);
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={cn("overflow-visible", className)}>
      <defs>
        <radialGradient id={`${id}g`} cx="50" cy="112" r="68" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--spark)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--spark)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}s`}>
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.3" stopColor="var(--ember)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--spark)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r={R} fill={`url(#${id}g)`} stroke="var(--panel-line)" strokeWidth="0.6" />
      <circle
        cx="50"
        cy="50"
        r={R}
        fill="none"
        stroke="var(--spark)"
        strokeWidth="1.1"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={`${part.toFixed(4)} 1`}
        transform="rotate(-90 50 50)"
      />
      <circle cx={x} cy={y} r="5" fill={`url(#${id}s)`} />
    </svg>
  );
}
