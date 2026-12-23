import { isDemoSummary, summaryBody } from "@/lib/ai/summary-prompt";
import { cn } from "@/lib/utils";

/** An AI-written project overview, always labelled as such (judges must not mistake it for the team's own text). */
export function AiSummary({ text, className, compact }: { text: string; className?: string; compact?: boolean }) {
  const demo = isDemoSummary(text);
  return (
    <section
      aria-label={demo ? "Ukážkové zhrnutie" : "AI zhrnutie"}
      className={cn("flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3", className)}
    >
      <p className="flex flex-wrap items-center gap-x-2 type-label text-muted-foreground">
        <span aria-hidden="true">✦</span>
        {demo ? "Ukážkové zhrnutie (demo, bez AI)" : "AI zhrnutie"}
      </p>
      <p className={cn("leading-relaxed", compact ? "text-sm" : "text-[15px]")}>{summaryBody(text)}</p>
      {!compact && (
        <p className="text-xs text-muted-foreground">
          Vygenerované z údajov, ktoré odovzdal tím. Môže obsahovať nepresnosti, rozhoduje samotný projekt.
        </p>
      )}
    </section>
  );
}
