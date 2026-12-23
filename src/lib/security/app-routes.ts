import fs from "node:fs";
import path from "node:path";

/**
 * Every page and API route of the app, found on disk (so the security tests cover new ones without an edit).
 * Test-only: reads src/app with node:fs.
 */
export type AppRoute = {
  /** Repo-relative, forward slashes. */
  file: string;
  kind: "page" | "route";
  /** Address without route groups, dynamic segments kept as written: /admin/hackathons/[id]. */
  url: string;
  /** Folder names from src/app down, groups included: what Next's router tree is built from. */
  segments: string[];
};

const APP_DIR = path.join(process.cwd(), "src", "app");

export function listAppRoutes(dir = APP_DIR, segments: string[] = []): AppRoute[] {
  const out: AppRoute[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith("_")) continue; // private folders are not addresses
      out.push(...listAppRoutes(full, [...segments, entry.name]));
      continue;
    }
    const kind = /^page\.[jt]sx?$/.test(entry.name) ? "page" : /^route\.[jt]sx?$/.test(entry.name) ? "route" : null;
    if (!kind) continue;
    const visible = segments.filter((s) => !/^\(.*\)$/.test(s) && !s.startsWith("@"));
    out.push({
      file: path.relative(process.cwd(), full).replaceAll("\\", "/"),
      kind,
      url: "/" + visible.join("/"),
      segments,
    });
  }
  return out.sort((a, b) => a.url.localeCompare(b.url));
}

/** Fills [param] segments with sample values; a missing sample stays as written (the request then 404s). */
export function fillParams(url: string, samples: Record<string, string>): string {
  const path = url.replace(/\/\[\[\.\.\.[^\]]+\]\]/g, ""); // an optional [[...rest]] may be left out
  return path.replace(/\[([^\]]+)\]/g, (whole, name: string) => samples[name] ?? whole);
}
