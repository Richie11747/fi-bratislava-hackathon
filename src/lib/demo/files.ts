import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { DEMO_DIR } from "./db";

/** Demo stand-in for the Supabase "pitch-decks" bucket: files under .demo-data/decks. */
const DECK_DIR = path.join(DEMO_DIR, "decks");
const SAFE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/pitch-deck\.pdf$/;

function resolve(p: string) {
  if (!SAFE_PATH.test(p)) throw new Error("invalid deck path");
  return path.join(DECK_DIR, ...p.split("/"));
}

export async function saveDemoDeck(p: string, file: File) {
  const target = resolve(p);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, Buffer.from(await file.arrayBuffer()));
}

export async function readDemoDeck(p: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(resolve(p));
  } catch {
    return null;
  }
}

export function parseDeckPath(p: string): { hackathonId: string; teamId: string } | null {
  if (!SAFE_PATH.test(p)) return null;
  const [hackathonId, teamId] = p.split("/");
  return { hackathonId, teamId };
}
