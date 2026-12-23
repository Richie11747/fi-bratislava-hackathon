/** Pure helpers for the admin: next year's edition and reordering lists. */

type EditionDates = {
  registrationOpensAt: Date | null;
  registrationClosesAt: Date | null;
  startsAt: Date | null;
  submissionDeadline: Date | null;
  endsAt: Date | null;
};

/** The milliseconds every date moves by so the old start lands on `newStart` (no old start: nothing moves). */
export function editionShift(oldStart: Date | null, newStart: Date): number | null {
  return oldStart ? newStart.getTime() - oldStart.getTime() : null;
}

export function shiftDate(d: Date | null, shift: number | null): Date | null {
  return d && shift !== null ? new Date(d.getTime() + shift) : null;
}

/** The new edition's dates: all shifted together, so registration, deadline and end keep their distances. */
export function nextEditionDates(old: EditionDates, newStart: Date): EditionDates {
  const shift = editionShift(old.startsAt, newStart);
  return {
    registrationOpensAt: shiftDate(old.registrationOpensAt, shift),
    registrationClosesAt: shiftDate(old.registrationClosesAt, shift),
    startsAt: newStart,
    submissionDeadline: shiftDate(old.submissionDeadline, shift),
    endsAt: shiftDate(old.endsAt, shift),
  };
}

/** `base`, or `base-2`, `base-3`… when the slug is taken. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/** The ids in their new order after moving `id` one place up or down (unchanged at the ends or when missing). */
export function moveInList(ids: readonly string[], id: string, direction: "up" | "down"): string[] {
  const out = [...ids];
  const i = out.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}
