"use client";

import { useEffect, useState } from "react";
import {
  isSubmissionItem,
  missingItems,
  submissionChecklist,
  type SubmissionItemKey,
  type SubmissionValues,
} from "@/lib/hackathon/submission-checklist";
import { cn } from "@/lib/utils";
import { Check } from "./hackathon-bits";

/** "What to hand in" next to the submission form. Ticks items off while the team is typing, before saving. */
export function SubmissionChecklist({ required, saved }: { required: string[]; saved: SubmissionValues }) {
  const [typed, setTyped] = useState<Partial<SubmissionValues>>({});

  useEffect(() => {
    function onInput(e: Event) {
      const el = e.target;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !isSubmissionItem(el.name)) return;
      const key: SubmissionItemKey = el.name;
      const filled =
        el instanceof HTMLInputElement && el.type === "file" ? Boolean(el.files?.length) : el.value.trim() !== "";
      setTyped((prev) => ({ ...prev, [key]: filled }));
    }
    document.addEventListener("input", onInput);
    return () => document.removeEventListener("input", onInput);
  }, []);

  const values = { ...saved, ...typed };
  if (saved.pitchDeck) values.pitchDeck = true; // an uploaded deck stays until it is replaced
  const items = submissionChecklist(required, values);
  const must = items.filter((i) => i.required);
  const optional = items.filter((i) => !i.required);
  const missing = missingItems(items).length;

  return (
    <section aria-labelledby="co-odovzdat" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="co-odovzdat" className="type-display text-2xl">
          Čo odovzdať
        </h2>
        <span className="text-sm font-semibold tabular-nums">
          {must.length - missing} / {must.length}
        </span>
      </div>
      <ChecklistRows items={must} />
      <p
        aria-live="polite"
        className={cn(
          "px-3.5 py-2.5 text-sm font-semibold",
          missing === 0 ? "rounded-xl bg-spark-soft text-spark-soft-foreground" : "rounded-xl bg-muted text-foreground",
        )}
      >
        {missing === 0 ? "Všetko povinné je hotové, môžete odovzdať." : `Do odovzdania chýba: ${missing}`}
      </p>
      {optional.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="type-label text-muted-foreground">Nepovinné, ale pomôže</h3>
          <ChecklistRows items={optional} compact />
        </div>
      )}
    </section>
  );
}

function ChecklistRows({ items, compact }: { items: ReturnType<typeof submissionChecklist>; compact?: boolean }) {
  return (
    <ul className={cn("flex flex-col", compact ? "gap-2" : "gap-3")}>
      {items.map((i) => (
        <li key={i.key} className="flex items-start gap-3">
          {i.done ? (
            <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-spark text-ink">
              <Check />
            </span>
          ) : (
            <span aria-hidden className="size-[22px] shrink-0 rounded-full border border-input" />
          )}
          <span className="flex flex-col">
            <a href={`#${i.key}`} className={cn("underline-offset-4 hover:underline", !compact && "font-semibold")}>
              {i.label}
            </a>
            {!compact && <span className="text-[13px] text-muted-foreground">{i.hint}</span>}
          </span>
          <span className="sr-only">{i.done ? "(hotovo)" : "(chýba)"}</span>
        </li>
      ))}
    </ul>
  );
}
