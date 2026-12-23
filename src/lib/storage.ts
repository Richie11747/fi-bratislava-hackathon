import "server-only";
import { ActionError } from "@/lib/actions/result";
import { createServiceClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/env";
import { saveDemoDeck } from "@/lib/demo/files";

/**
 * Pitch decks live in a private bucket (drizzle/0002_storage.sql: PDF, max 20 MB). The browser uploads straight
 * to it with a one-time link, because the hosting accepts only small requests (Vercel: 4.5 MB). Every upload gets
 * its own file name; it becomes the team's deck only when the form is saved (acceptUploadedDeck), so a link
 * handed out before the deadline can't change the project after it.
 */
const PITCH_DECK_BUCKET = "pitch-decks";
const MAX_DECK_BYTES = 20 * 1024 * 1024;
/** Uploads nobody saved are removed after this long (upload links are valid for 2 hours). */
const LEFTOVER_MS = 3 * 60 * 60_000;

const bucket = () => createServiceClient().storage.from(PITCH_DECK_BUCKET);
const teamFolder = (hackathonId: string, teamId: string) => `${hackathonId}/${teamId}`;

/** One-time upload link for a new deck of this team. The caller checks that the user may edit the project. */
export async function createDeckUpload(hackathonId: string, teamId: string) {
  const path = `${teamFolder(hackathonId, teamId)}/pitch-deck-${crypto.randomUUID()}.pdf`;
  const { data, error } = await bucket().createSignedUploadUrl(path);
  if (error) {
    console.error("[storage] upload link failed", error.message);
    throw new ActionError("Nahrávanie pitch decku zlyhalo.");
  }
  return { bucket: PITCH_DECK_BUCKET, path, token: data.token };
}

/** Only a file created by createDeckUpload for this very team. */
export function isTeamDeckPath(path: string, hackathonId: string, teamId: string): boolean {
  const prefix = `${teamFolder(hackathonId, teamId)}/pitch-deck-`;
  return path.startsWith(prefix) && /^[0-9a-f-]{36}\.pdf$/.test(path.slice(prefix.length));
}

/** Checks a file the browser uploaded (right team, really a PDF; the bucket enforces the size) and returns its path. */
export async function acceptUploadedDeck(hackathonId: string, teamId: string, path: string): Promise<string> {
  if (!isTeamDeckPath(path, hackathonId, teamId)) throw new ActionError("Neplatný pitch deck. Nahraj ho znova.");
  const { data } = await bucket().createSignedUrl(path, 60);
  const head = data && (await readHead(data.signedUrl).catch(() => null));
  if (!head) throw new ActionError("Pitch deck sa nenahral. Vyber súbor znova.");
  if (!head.startsWith("%PDF")) {
    await bucket().remove([path]);
    throw new ActionError("Pitch deck musí byť PDF.");
  }
  return path;
}

/**
 * The first bytes of a stored file, or null when it isn't there. Aborts the download afterwards instead of waiting
 * for `reader.cancel()`: Next can hold a second copy of the response, and then that promise never settles.
 */
async function readHead(url: string): Promise<string | null> {
  const stop = new AbortController();
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(10_000)]);
  try {
    const res = await fetch(url, { headers: { Range: "bytes=0-4" }, cache: "no-store", signal });
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    let head = "";
    while (head.length < 4) {
      const { done, value } = await reader.read();
      if (done) break;
      head += String.fromCharCode(...value.slice(0, 8));
    }
    return head;
  } finally {
    stop.abort();
  }
}

/** Demo mode: the file comes with the form and is stored on disk. */
export async function saveDeckFile(hackathonId: string, teamId: string, file: File): Promise<string> {
  if (!isDemoMode()) throw new ActionError("Pitch deck sa nenahral. Obnov stránku a vyber súbor znova.");
  if (file.size > MAX_DECK_BYTES) throw new ActionError("Pitch deck môže mať najviac 20 MB.");
  const head = await file.slice(0, 5).text();
  if (file.type !== "application/pdf" || !head.startsWith("%PDF")) throw new ActionError("Pitch deck musí byť PDF.");
  const path = `${teamFolder(hackathonId, teamId)}/pitch-deck.pdf`;
  await saveDemoDeck(path, file);
  return path;
}

/** Short-lived link for team members and judges. */
export async function getPitchDeckUrl(path: string, expiresIn = 3600): Promise<string | null> {
  if (isDemoMode()) return `/api/demo-deck?path=${encodeURIComponent(path)}`;
  const { data } = await bucket().createSignedUrl(path, expiresIn);
  return data?.signedUrl ?? null;
}

/** After a new deck is saved: drops the team's previous one and old uploads nobody saved. Never throws. */
export async function removeOldDecks(current: string, previous: string | null, now = Date.now()): Promise<void> {
  if (isDemoMode()) return;
  await removeFromFolder(
    current,
    (f) => f.path !== current && (f.path === previous || now - f.createdAt > LEFTOVER_MS),
  );
}

/**
 * Removes everything stored for the teams these decks belong to, unsaved uploads included (team, account or
 * retention deletion). Never throws: a leftover file is not worth failing over.
 */
export async function removePitchDecks(paths: string[]): Promise<void> {
  if (isDemoMode()) return;
  for (const path of paths) await removeFromFolder(path, () => true);
}

async function removeFromFolder(deckPath: string, which: (f: { path: string; createdAt: number }) => boolean) {
  const folder = deckPath.slice(0, deckPath.lastIndexOf("/"));
  try {
    const { data, error } = await bucket().list(folder, { limit: 1000 });
    if (error) throw error;
    const doomed = data
      .map((f) => ({ path: `${folder}/${f.name}`, createdAt: f.created_at ? Date.parse(f.created_at) : 0 }))
      .filter(which)
      .map((f) => f.path);
    if (doomed.length === 0) return;
    const removed = await bucket().remove(doomed);
    if (removed.error) throw removed.error;
  } catch (err) {
    console.error("[storage] remove failed", err instanceof Error ? err.message : err);
  }
}
