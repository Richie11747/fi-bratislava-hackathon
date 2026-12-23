import { Check, initials } from "@/components/features/hackathon-bits";
import type { ProjectState } from "@/lib/db/queries/event";
import type { EventPhase } from "@/lib/hackathon/phases";
import { formatWeekdayTime } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Event timeline: done (check), now (lit dot + "Teraz"), todo (empty ring). State is never color only. */
export function PhaseTimeline({ phases, className }: { phases: EventPhase[]; className?: string }) {
  return (
    <ol aria-label="Fázy eventu" className={cn("grid border-t border-border sm:grid-cols-5", className)}>
      {phases.map((p, i) => (
        <li
          key={p.key}
          aria-current={p.state === "now" ? "step" : undefined}
          className={cn(
            "flex items-start gap-3 border-b border-border px-1 py-4 sm:flex-col sm:border-r sm:border-b-0 sm:px-4 sm:first:pl-1 sm:last:border-r-0",
            p.state === "now" && "now-glow sm:first:pl-4",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border",
              p.state === "done" && "border-panel-line bg-panel text-ember",
              p.state === "now" && "border-spark bg-spark",
              p.state === "todo" && "border-input",
            )}
          >
            {p.state === "done" && <Check className="size-3.5" />}
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-xs font-semibold tabular-nums">
              {String(i + 1).padStart(2, "0")} · {p.state === "done" ? "Hotovo" : p.state === "now" ? "Teraz" : "Čaká"}
            </span>
            <span className="text-lg leading-tight font-semibold">{p.label}</span>
            {p.at && (
              <span className={cn("text-xs tabular-nums", "text-muted-foreground")}>{formatWeekdayTime(p.at)}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

const PROJECT_LABEL: Record<ProjectState, string> = {
  none: "Bez projektu",
  draft: "Rozpracovaný",
  submitted: "Odovzdaný",
};

/** Project progress of a team, as text plus a shape (never color only). */
export function ProjectStateTag({ state, className }: { state: ProjectState; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums",
        state === "submitted" && "border-panel-line bg-panel text-ember",
        state === "draft" && "border-input",
        state === "none" && "border-dashed border-input text-muted-foreground",
        className,
      )}
    >
      {state === "submitted" ? <Check className="size-3" /> : <span aria-hidden>{state === "draft" ? "◐" : "○"}</span>}
      {PROJECT_LABEL[state]}
    </span>
  );
}

const TINTS = ["bg-ember", "bg-foreground", "bg-spark", "bg-panel-muted"];

/** Members as initials in circles; the full names are in the accessible label and title. */
export function MemberSquares({
  members,
  free = 0,
  size = "md",
}: {
  members: { userId: string; fullName: string | null }[];
  free?: number;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "size-12 text-sm" : "size-9 text-xs";
  return (
    <ul
      aria-label={`Členovia: ${members.map((m) => m.fullName ?? "bez mena").join(", ")}`}
      className="flex flex-wrap gap-1.5"
    >
      {members.map((m, i) => (
        <li
          key={m.userId}
          title={m.fullName ?? undefined}
          aria-hidden
          className={cn(
            "flex items-center justify-center rounded-full font-semibold text-ink",
            box,
            TINTS[i % TINTS.length],
          )}
        >
          {initials(m.fullName)}
        </li>
      ))}
      {Array.from({ length: free }, (_, i) => (
        <li
          key={`free-${i}`}
          aria-hidden
          className={cn(
            "flex items-center justify-center rounded-full border border-dashed border-input text-muted-foreground",
            box,
          )}
        >
          +
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bar for a 0–100 total; the number next to it carries the meaning. */
export function ScoreBar({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block h-2 w-full overflow-hidden rounded-full bg-panel-line", className)}>
      <span className="absolute inset-y-0 left-0 bg-spark" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}

/** Stat tile: big mono number with a label, separated by lines (no rounded cards). */
export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-r border-border py-4 pr-5 pl-5 max-md:odd:pl-1 max-md:even:border-r-0 md:first:pl-1 md:last:border-r-0">
      <span className="type-label text-muted-foreground">{label}</span>
      <span className="type-display text-[clamp(2rem,4vw,3rem)] leading-none tabular-nums">{value}</span>
      {note && <span className="text-xs text-muted-foreground tabular-nums">{note}</span>}
    </div>
  );
}
