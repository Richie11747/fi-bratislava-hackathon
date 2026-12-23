const same = (a: string, b: string) => a.trim().toLocaleLowerCase("sk") === b.trim().toLocaleLowerCase("sk");

/**
 * A category's own prize, or null when it only repeats the hackathon's main prize. Pages already show the main prize
 * once, so a badge with the same text on every category is noise.
 */
export function extraPrize(prize: string | null | undefined, mainPrize: string | null | undefined): string | null {
  const p = prize?.trim();
  if (!p) return null;
  return mainPrize && same(p, mainPrize) ? null : p;
}
