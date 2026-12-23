/**
 * What a team has to hand in. Organizers pick the required items per hackathon (hackathons.required_items);
 * the same list drives the checklist the team sees, the lobby progress and the check on submit. Pure, no DB.
 */
export const SUBMISSION_ITEMS = {
  summary: { label: "Projekt jednou vetou", hint: "Prvé, čo porota uvidí." },
  repoUrl: { label: "Repozitár", hint: "Kód, ktorý vznikol počas hackathonu." },
  demoUrl: { label: "Funkčné demo", hint: "Odkaz, ktorý si porota vie otvoriť." },
  videoUrl: { label: "Video do 3 minút", hint: "YouTube, Vimeo alebo Loom." },
  description: { label: "Popis projektu", hint: "Problém, riešenie, pre koho." },
  pitchDeck: { label: "Pitch deck (PDF)", hint: "Najviac 20 MB." },
} as const;

export type SubmissionItemKey = keyof typeof SUBMISSION_ITEMS;
export const SUBMISSION_ITEM_KEYS = Object.keys(SUBMISSION_ITEMS) as SubmissionItemKey[];
export type SubmissionValues = Record<SubmissionItemKey, boolean>;
type ChecklistItem = { key: SubmissionItemKey; label: string; hint: string; required: boolean; done: boolean };

export function isSubmissionItem(v: string): v is SubmissionItemKey {
  return v in SUBMISSION_ITEMS;
}

/** Which items are filled in, for a saved submission or a form about to be saved. */
export function submissionValues(
  s: {
    summary?: string | null;
    repoUrl?: string | null;
    demoUrl?: string | null;
    videoUrl?: string | null;
    description?: string | null;
    pitchDeckPath?: string | null;
  } | null,
): SubmissionValues {
  return {
    summary: Boolean(s?.summary),
    repoUrl: Boolean(s?.repoUrl),
    demoUrl: Boolean(s?.demoUrl),
    videoUrl: Boolean(s?.videoUrl),
    description: Boolean(s?.description),
    pitchDeck: Boolean(s?.pitchDeckPath),
  };
}

/** Required items first. With nothing picked by the organizers, a repository or a demo is enough. */
export function submissionChecklist(required: readonly string[], values: SubmissionValues): ChecklistItem[] {
  const items = SUBMISSION_ITEM_KEYS.map((key) => ({
    key,
    ...SUBMISSION_ITEMS[key],
    required: required.includes(key),
    done: values[key],
  }));
  if (!items.some((i) => i.required)) {
    return [
      {
        key: "repoUrl",
        label: "Repozitár alebo demo",
        hint: "Stačí jedno z nich.",
        required: true,
        done: values.repoUrl || values.demoUrl,
      },
      ...items.filter((i) => i.key !== "repoUrl" && i.key !== "demoUrl"),
    ];
  }
  return [...items.filter((i) => i.required), ...items.filter((i) => !i.required)];
}

export function missingItems(items: ChecklistItem[]): ChecklistItem[] {
  return items.filter((i) => i.required && !i.done);
}
