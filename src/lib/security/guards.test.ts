import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  ACCESS_RULES,
  GUARD_FUNCTIONS,
  PUBLIC_ACTIONS,
  RISKY_PATTERNS,
  SERVER_SECRETS,
  ruleFor,
} from "./access-policy";
import { listAppRoutes } from "./app-routes";

/**
 * Static security checks over the whole source tree. They know no feature by name: pages, API routes and
 * server actions are found on disk, and what is allowed comes from access-policy.ts.
 * A failure names the file and says which rule to add or which check is missing.
 */

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const rel = (f: string) => path.relative(ROOT, f).replaceAll("\\", "/");

function sourceFiles(dir = SRC): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "test" ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(e.name) && !/\.(test|spec)\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts")
      ? [full]
      : [];
  });
}

// ---- a small code index: top-level functions per file and where imported names come from ----

type FileInfo = {
  file: string;
  text: string;
  sf: ts.SourceFile;
  directive: string | null;
  /** Top-level function-like declarations by name ("default" for the default export). */
  defs: Map<string, ts.Node>;
  exported: Set<string>;
  /** Local name → [resolved file, imported name]. */
  imports: Map<string, [string, string]>;
  importedFiles: string[];
};

const FILES = new Map<string, FileInfo>();

function resolveModule(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")])
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return path.normalize(c);
  return null;
}

const hasModifier = (n: ts.Node, kind: ts.SyntaxKind) =>
  ts.canHaveModifiers(n) && (ts.getModifiers(n) ?? []).some((m) => m.kind === kind);

function info(file: string): FileInfo {
  const cached = FILES.get(file);
  if (cached) return cached;
  const text = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const first = sf.statements[0];
  const directive =
    first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) ? first.expression.text : null;
  const fi: FileInfo = {
    file,
    text,
    sf,
    directive,
    defs: new Map(),
    exported: new Set(),
    imports: new Map(),
    importedFiles: [],
  };
  FILES.set(file, fi);
  for (const st of sf.statements) {
    const exported = hasModifier(st, ts.SyntaxKind.ExportKeyword);
    if (ts.isFunctionDeclaration(st)) {
      const isDefault = hasModifier(st, ts.SyntaxKind.DefaultKeyword);
      if (st.name) fi.defs.set(st.name.text, st);
      if (isDefault) fi.defs.set("default", st);
      if (exported) fi.exported.add(isDefault ? "default" : st.name!.text);
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations)
        if (ts.isIdentifier(d.name) && d.initializer) {
          fi.defs.set(d.name.text, d.initializer);
          if (exported) fi.exported.add(d.name.text);
        }
    } else if (ts.isExportAssignment(st)) {
      fi.defs.set("default", st.expression);
      fi.exported.add("default");
    } else if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      if (st.importClause?.isTypeOnly) continue;
      const target = resolveModule(file, st.moduleSpecifier.text);
      if (!target) continue;
      fi.importedFiles.push(target);
      const named = st.importClause?.namedBindings;
      if (st.importClause?.name) fi.imports.set(st.importClause.name.text, [target, "default"]);
      if (named && ts.isNamedImports(named))
        for (const el of named.elements)
          if (!el.isTypeOnly) fi.imports.set(el.name.text, [target, (el.propertyName ?? el.name).text]);
    }
  }
  return fi;
}

/** Finds a function by the name it is called with in `file`: own declaration first, then the import. */
function lookup(file: string, name: string): [string, ts.Node] | null {
  const fi = info(file);
  const own = fi.defs.get(name);
  if (own) return [file, own];
  const imp = fi.imports.get(name);
  if (!imp) return null;
  const node = info(imp[0]).defs.get(imp[1]);
  return node ? [imp[0], node] : null;
}

/** Does this code call a guard, directly or through functions it calls (in any file)? */
function reachesGuard(file: string, node: ts.Node, seen = new Set<ts.Node>()): boolean {
  if (seen.has(node)) return false;
  seen.add(node);
  let found = false;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const name = n.expression.text;
      if (GUARD_FUNCTIONS.includes(name)) return void (found = true);
      const target = lookup(file, name);
      if (target && reachesGuard(target[0], target[1], seen)) return void (found = true);
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

const ALL = sourceFiles().map((f) => info(path.normalize(f)));
const ROUTES = listAppRoutes();

describe("every address has an access rule", () => {
  it.each(ROUTES.map((r) => [r.url, r.file]))("%s", (url, file) => {
    expect(ruleFor(url), `${file}: pridaj pravidlo pre ${url} do src/lib/security/access-policy.ts`).toBeDefined();
  });

  it("has no stale rules", () => {
    const stale = ACCESS_RULES.filter((r) => !ROUTES.some((route) => ruleFor(route.url) === r)).map((r) => r.pattern);
    expect(stale, "pravidlá bez stránky: zmaž ich alebo oprav vzor").toEqual([]);
  });
});

describe("protected addresses check the caller themselves (a layout alone can be skipped)", () => {
  const protectedRoutes = ROUTES.filter((r) => ruleFor(r.url) && ruleFor(r.url)!.access !== "public");
  it.each(protectedRoutes.map((r) => [r.url, r.file, ruleFor(r.url)!.access]))("%s (%s, %s)", (_url, file, access) => {
    const fi = info(path.normalize(path.join(ROOT, file)));
    const handlers = /page\.[jt]sx?$/.test(file)
      ? ["default"]
      : [...fi.exported].filter((n) => /^(GET|POST|PUT|PATCH|DELETE|HEAD)$/.test(n));
    expect(handlers.length, `${file}: nenašiel som export stránky/handlera`).toBeGreaterThan(0);
    for (const h of handlers) {
      const node = fi.defs.get(h)!;
      if (access === "secret") {
        const reads = SERVER_SECRETS.some((s) => node.getText().includes(`process.env.${s}`));
        expect(reads, `${file} ${h}: má overiť serverové tajomstvo`).toBe(true);
      } else {
        expect(reachesGuard(fi.file, node), `${file} ${h}: nevolá ${GUARD_FUNCTIONS.join("/")}`).toBe(true);
      }
    }
  });
});

describe("server actions check the caller", () => {
  const actions = ALL.filter((f) => f.directive === "use server").flatMap((f) =>
    [...f.exported].map((name) => [name, rel(f.file)] as const),
  );

  it("finds the actions", () => expect(actions.length).toBeGreaterThan(10));

  it.each(actions)("%s (%s)", (name, file) => {
    if (name in PUBLIC_ACTIONS) return;
    const fi = info(path.normalize(path.join(ROOT, file)));
    expect(
      reachesGuard(fi.file, fi.defs.get(name)!),
      `${file}: akcia ${name} je verejný endpoint a nevolá ${GUARD_FUNCTIONS.join("/")}. ` +
        "Pridaj kontrolu, alebo ju zapíš do PUBLIC_ACTIONS s dôvodom.",
    ).toBe(true);
  });

  it("public actions still exist", () => {
    const names = new Set(actions.map(([n]) => n));
    expect(Object.keys(PUBLIC_ACTIONS).filter((n) => !names.has(n))).toEqual([]);
  });

  it("has no inline server actions outside 'use server' files", () => {
    const inline = ALL.filter((f) => f.directive !== "use server" && /^\s*["']use server["'];?\s*$/m.test(f.text));
    expect(
      inline.map((f) => rel(f.file)),
      "inline akcie test nevidí: presuň ich do súboru s 'use server'",
    ).toEqual([]);
  });
});

describe("secrets stay on the server", () => {
  // Every file the browser bundle can contain: "use client" files and all they import.
  // A "use server" file reaches the browser only as a reference to call, not as code.
  const client = new Set<string>();
  const walk = (f: string) => {
    if (client.has(f) || info(f).directive === "use server") return;
    client.add(f);
    info(f).importedFiles.forEach(walk);
  };
  ALL.filter((f) => f.directive === "use client").forEach((f) => walk(f.file));

  it("finds the browser code", () => expect(client.size).toBeGreaterThan(10));

  it.each(SERVER_SECRETS)("%s is not read by browser code", (secret) => {
    const read = new RegExp(`\\.${secret}\\b|\\[["'\`]${secret}["'\`]\\]`); // env.X, process.env.X, env["X"]
    const readers = [...client].filter((f) => read.test(info(f).text)).map(rel);
    expect(readers, `${secret} číta kód, ktorý ide aj do prehliadača`).toEqual([]);
  });

  it("server-only modules are not imported by browser code", () => {
    const bad = [...client].filter((f) => /^import\s+["']server-only["']/m.test(info(f).text)).map(rel);
    expect(bad).toEqual([]);
  });
});

describe("risky code patterns only where allowed", () => {
  it.each(RISKY_PATTERNS.map((p) => [p.name, p] as const))("%s", (_name, p) => {
    const found = ALL.filter((f) => p.regex.test(f.text) && !f.file.endsWith("access-policy.ts")).map((f) =>
      rel(f.file),
    );
    expect(found.filter((f) => !(f in p.allowed))).toEqual([]);
  });
});
