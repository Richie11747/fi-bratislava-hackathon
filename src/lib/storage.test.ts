import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Supabase mode with a fake bucket: which files are accepted and which ones get cleaned up.
process.env.DATABASE_URL = "postgres://unused";
const H = "00000000-0000-4000-b000-000000000001";
const T = "00000000-0000-4000-c000-000000000001";
const OTHER = "00000000-0000-4000-c000-000000000002";
const files = new Map<string, { body: string; created_at: string }>();

const bucket = {
  createSignedUploadUrl: async (path: string) => ({ data: { path, token: "t", signedUrl: "" }, error: null }),
  createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://storage.test/${path}` }, error: null }),
  list: async (folder: string) => ({
    data: [...files].flatMap(([p, f]) =>
      p.startsWith(`${folder}/`) ? [{ name: p.slice(folder.length + 1), created_at: f.created_at }] : [],
    ),
    error: null,
  }),
  remove: async (paths: string[]) => {
    for (const p of paths) files.delete(p);
    return { error: null };
  },
};
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: () => ({ storage: { from: () => bucket } }) }));

const { acceptUploadedDeck, createDeckUpload, isTeamDeckPath, removeOldDecks, removePitchDecks } =
  await import("./storage");

const put = (path: string, body = "%PDF-1.7 …", created_at = new Date().toISOString()) =>
  files.set(path, { body, created_at });

beforeEach(() => {
  files.clear();
  vi.stubGlobal("fetch", async (url: string) => {
    const f = files.get(url.replace("https://storage.test/", ""));
    return f ? new Response(f.body) : new Response("not found", { status: 404 });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("pitch deck upload", () => {
  it("accepts a PDF uploaded through the team's own link", async () => {
    const { path } = await createDeckUpload(H, T);
    expect(isTeamDeckPath(path, H, T)).toBe(true);
    put(path);
    expect(await acceptUploadedDeck(H, T, path)).toBe(path);
  });

  it("refuses another team's file and made-up paths", async () => {
    const { path } = await createDeckUpload(H, OTHER);
    put(path);
    for (const p of [
      path,
      `${H}/${T}/../${OTHER}/pitch-deck.pdf`,
      `${H}/${T}/pitch-deck-x.pdf`,
      "https://evil.sk/a.pdf",
    ])
      await expect(acceptUploadedDeck(H, T, p), p).rejects.toThrow("Neplatný pitch deck");
    expect(files.has(path)).toBe(true);
  });

  it("refuses a missing file and removes one that isn't a PDF", async () => {
    const { path } = await createDeckUpload(H, T);
    await expect(acceptUploadedDeck(H, T, path)).rejects.toThrow("nenahral");
    put(path, "<html>");
    await expect(acceptUploadedDeck(H, T, path)).rejects.toThrow("musí byť PDF");
    expect(files.size).toBe(0);
  });
});

describe("pitch deck clean-up", () => {
  it("after saving drops the previous deck and forgotten uploads, keeps a teammate's fresh one", async () => {
    const dir = `${H}/${T}`;
    put(`${dir}/old.pdf`);
    put(`${dir}/forgotten.pdf`, "%PDF", new Date(Date.now() - 5 * 3_600_000).toISOString());
    put(`${dir}/teammate.pdf`);
    put(`${dir}/new.pdf`);
    await removeOldDecks(`${dir}/new.pdf`, `${dir}/old.pdf`);
    expect([...files.keys()]).toEqual([`${dir}/teammate.pdf`, `${dir}/new.pdf`]);
  });

  it("deleting a team removes all its files and nobody else's", async () => {
    put(`${H}/${T}/a.pdf`);
    put(`${H}/${T}/b.pdf`);
    put(`${H}/${OTHER}/c.pdf`);
    await removePitchDecks([`${H}/${T}/a.pdf`]);
    expect([...files.keys()]).toEqual([`${H}/${OTHER}/c.pdf`]);
  });
});
