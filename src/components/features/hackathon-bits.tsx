import Link from "next/link";
import type { Hackathon, HackathonStatus } from "@/lib/db/schema";
import { STATUS_LABEL } from "@/lib/hackathon/rules";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Colour of the status dot. The label is always written next to it, so colour never carries it alone. */
const STATUS_DOT: Record<HackathonStatus, string> = {
  draft: "bg-status-done",
  registration: "bg-status-open",
  live: "bg-status-live shadow-[0_0_10px_var(--status-live)]",
  judging: "bg-status-judging",
  finished: "bg-status-done",
};

export function StatusBadge({ status, className }: { status: HackathonStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[13px] whitespace-nowrap", className)}>
      <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", STATUS_DOT[status])} />
      <span className={status === "live" ? "text-foreground" : "text-muted-foreground"}>{STATUS_LABEL[status]}</span>
    </span>
  );
}

export function HackathonCard({ h, href, cta = "Detail hackathonu" }: { h: Hackathon; href: string; cta?: string }) {
  return (
    <Link href={href} className="group flex lift flex-col gap-4 rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusBadge status={h.status} />
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatDate(h.startsAt)} – {formatDate(h.endsAt)}
        </span>
      </div>
      <span className="type-display text-h3 transition-colors group-hover:text-spark">{h.title}</span>
      {h.kind === "hosted" && h.hostName && <span className="font-semibold">Hostí {h.hostName}</span>}
      {h.tagline && <span className="text-muted-foreground">{h.tagline}</span>}
      {h.mainPrize && (
        <span className="text-[15px]">
          <span className="text-muted-foreground">Cena: </span>
          <span className="font-semibold text-ember">{h.mainPrize}</span>
        </span>
      )}
      <span className="mt-auto flex items-center gap-2 pt-2 text-sm font-semibold">
        {cta} <Arrow className="size-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

export function Arrow({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className={className}>
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  );
}

export function Check({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className={cn("size-3.5", className)}>
      <path d="M2 7.5l3.2 3L12 3.5" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** Initials for avatars ("Jana Nováková" → "JN", e-mail → first two letters). */
export function initials(name: string | null | undefined, fallback = "?"): string {
  const src = (name ?? "").trim();
  if (!src) return fallback;
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2);
  return letters.toUpperCase();
}

export function SetupNotice() {
  return (
    <div role="status" className="rounded-xl border border-warning/50 bg-card p-6 text-[15px]">
      <p className="mb-2 type-label text-warning">Chýba konfigurácia</p>
      Databáza nie je nakonfigurovaná. Doplň <code className="font-mono">DATABASE_URL</code> a Supabase kľúče do{" "}
      <code className="font-mono">.env.local</code> a spusti <code className="font-mono">npm run setup</code> (pozri
      README).
    </div>
  );
}

/** Quiet label above a display heading. */
export function SectionTitle({
  eyebrow,
  children,
  as: Tag = "h2",
  className,
  aside,
}: {
  eyebrow?: string;
  children: React.ReactNode;
  as?: "h1" | "h2" | "h3";
  className?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {eyebrow && <p className="type-label text-muted-foreground">{eyebrow}</p>}
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <Tag
          className={cn(
            "type-display leading-none",
            Tag === "h1" ? "text-[clamp(2.5rem,6vw,3.5rem)]" : "text-[clamp(1.75rem,4vw,2.5rem)]",
          )}
        >
          {children}
        </Tag>
        {aside}
      </div>
    </div>
  );
}

/** Empty state: a dashed frame with a sentence and an optional action. */
export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-input p-8">
      <p className="type-display text-h4">{title}</p>
      {children && <div className="flex flex-col items-start gap-4 text-muted-foreground">{children}</div>}
    </div>
  );
}
