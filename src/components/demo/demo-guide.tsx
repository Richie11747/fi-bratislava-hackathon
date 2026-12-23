"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { openGuideStep, restartGuide } from "@/lib/demo/guide-actions";
import type { GuideStep } from "@/lib/demo/guide";

const STORAGE_KEY = "fi-demo-guide-step";

const noSubscription = () => () => {};
function readSavedStep() {
  const saved = Number(sessionStorage.getItem(STORAGE_KEY));
  return Number.isInteger(saved) ? saved : 0;
}

/** Presenter's bar for a live demo: walks through the whole story and switches accounts on the way. */
export function DemoGuide({ steps }: { steps: GuideStep[] }) {
  // a reload in the middle of the demo keeps the step (sessionStorage); the server renders step 1
  const saved = useSyncExternalStore(noSubscription, readSavedStep, () => 0);
  const [chosen, setChosen] = useState<number | null>(null);
  const index = [chosen, saved].find((i) => i !== null && steps[i] !== undefined) ?? 0;
  const [open, setOpen] = useState(true);
  const [pending, startTransition] = useTransition();

  function go(next: number, action: () => Promise<void>) {
    // saved first: the action ends with a redirect, nothing after it runs
    sessionStorage.setItem(STORAGE_KEY, String(next));
    setChosen(next);
    startTransition(action);
  }

  const step = steps[index];
  const last = index === steps.length - 1;

  if (!open) {
    return (
      <Button size="sm" className="fixed right-4 bottom-4 z-40 print:hidden" onClick={() => setOpen(true)}>
        Ukážka {index + 1}/{steps.length}
      </Button>
    );
  }

  return (
    <>
      {/* keeps the end of the page reachable above the fixed bar */}
      <div aria-hidden className="h-40 sm:h-24 print:hidden" />
      <aside
        aria-label="Sprievodca ukážkou"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-spark bg-ink text-paper print:hidden"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-10">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <span className="sr-only">Krok ukážky</span>
            <select
              value={index}
              disabled={pending}
              onChange={(e) => {
                const next = Number(e.target.value);
                go(next, () => openGuideStep(next));
              }}
              className="h-9 rounded-sm border border-paper/40 bg-ink px-2"
            >
              {steps.map((s, i) => (
                <option key={s.title} value={i}>
                  {i + 1}. {s.title}
                </option>
              ))}
            </select>
          </label>
          <div aria-live="polite" className="min-w-0 flex-1 basis-72 text-sm leading-snug">
            <p className="font-semibold text-ember">{step.persona?.label ?? "Návštevník bez účtu"}</p>
            <p>{step.todo}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (window.confirm("Začať odznova? Ukážkové dáta sa vrátia na začiatok.")) go(0, restartGuide);
              }}
              className="cursor-pointer px-2 py-2 text-sm font-semibold underline underline-offset-4"
            >
              Odznova
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer px-2 py-2 text-sm font-semibold underline underline-offset-4"
            >
              Skryť
            </button>
            <Button size="sm" disabled={pending || last} onClick={() => go(index + 1, () => openGuideStep(index + 1))}>
              {pending ? "Otváram…" : "Ďalší krok →"}
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
}
