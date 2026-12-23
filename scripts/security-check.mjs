#!/usr/bin/env node
/**
 * npm run security       quick: dependencies, static checks, database grants, built browser files
 * npm run security:full  + every address × every role on a running server (Playwright) and Semgrep if installed
 *
 * The rules live in src/lib/security/access-policy.ts; this script only runs the checks and sums them up.
 * Exit code 1 when anything fails, so it can run in CI.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const full = process.argv.includes("--full");
const results = [];

function run(name, cmd, args) {
  process.stdout.write(`\n▶ ${name}\n`);
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  results.push([name, r.status === 0 ? "ok" : "FAIL"]);
}

// 1. Known vulnerabilities in dependencies
run("npm audit (známe zraniteľnosti v balíčkoch)", "npm", ["audit", "--audit-level=moderate"]);

// 2. Static checks + what the public Supabase key may do in the database
run("statické kontroly a prístup do databázy", "npx", [
  "vitest",
  "run",
  "src/lib/security",
  "src/lib/db/browser-access.test.ts",
  "src/lib/auth",
  "src/lib/csp.test.ts",
  "src/lib/csv.test.ts",
]);

// 3. Secrets in files the browser downloads
process.stdout.write("\n▶ tajomstvá v súboroch pre prehliadač\n");
const SECRET_VARS = (() => {
  const src = fs.readFileSync("src/lib/security/access-policy.ts", "utf8");
  const block = /SERVER_SECRETS = \[([^\]]+)\]/.exec(src)?.[1] ?? "";
  return [...block.matchAll(/"([A-Z0-9_]+)"/g)].map((m) => m[1]);
})();
const localEnv = fs.existsSync(".env.local")
  ? Object.fromEntries(
      fs
        .readFileSync(".env.local", "utf8")
        .split(/\r?\n/)
        .map((l) => /^([A-Z0-9_]+)=(.*)$/.exec(l.trim()))
        .filter(Boolean)
        .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
    )
  : {};
// values are only compared, never printed
const secretValues = SECRET_VARS.map((k) => [k, process.env[k] || localEnv[k]]).filter(([, v]) => v && v.length >= 8);
const PATTERNS = [
  ["Supabase secret kľúč", /sb_secret_[A-Za-z0-9_-]{10,}/],
  ["Anthropic kľúč", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["Resend kľúč", /\bre_[A-Za-z0-9]{20,}/],
  ["databázová adresa s heslom", /postgres(?:ql)?:\/\/[^:\s"'/]+:[^@\s"']{6,}@/],
];
function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (/\.(js|css|html|json|txt|map)$/.test(e.name)) yield p;
  }
}
const builds = fs
  .readdirSync(".")
  .filter((d) => d.startsWith(".next") && fs.existsSync(path.join(d, "static")))
  .map((d) => path.join(d, "static"));
const leaks = [];
let scanned = 0;
for (const dir of builds)
  for (const f of files(dir)) {
    const text = fs.readFileSync(f, "utf8");
    scanned++;
    for (const [name, re] of PATTERNS) if (re.test(text)) leaks.push(`${f}: ${name}`);
    for (const [k, v] of secretValues) if (text.includes(v)) leaks.push(`${f}: hodnota ${k}`);
    // a Supabase JWT with the service role would open the whole database
    for (const jwt of text.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g) ?? []) {
      try {
        const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
        if (payload.role === "service_role") leaks.push(`${f}: JWT so service_role`);
      } catch {
        // not a JWT after all
      }
    }
  }
if (!builds.length) results.push(["tajomstvá v súboroch pre prehliadač", "skipped", "žiadny build (.next*/static)"]);
else {
  const compared = secretValues.map(([k]) => k).join(", ") || "žiadne (.env.local chýba)";
  console.log(`  ${scanned} súborov v ${builds.join(", ")}; porovnané hodnoty: ${compared}`);
  leaks.forEach((l) => console.log(`  ✗ ${l}`));
  results.push(["tajomstvá v súboroch pre prehliadač", leaks.length ? "FAIL" : "ok"]);
}

if (full) {
  // 4. Every address × every role on a running server
  run("prístup ku všetkým adresám (Playwright)", "npx", [
    "playwright",
    "test",
    "e2e/11-security.spec.ts",
    "e2e/04-access-control.spec.ts",
  ]);
  // 5. Semgrep when installed (pip install semgrep, or SEMGREP_BIN=path); --metrics=off sends nothing out
  const semgrep = process.env.SEMGREP_BIN || "semgrep";
  if (spawnSync(semgrep, ["--version"], { shell: process.platform === "win32" }).status !== 0)
    results.push(["Semgrep", "skipped", "nie je nainštalovaný: pip install semgrep"]);
  else
    run("Semgrep (OWASP Top 10, React, TypeScript, tajomstvá)", semgrep, [
      ...["scan", "--metrics=off", "--error", "--quiet"],
      ...["--config", "p/owasp-top-ten", "--config", "p/typescript", "--config", "p/react"],
      ...["--config", "p/javascript", "--config", "p/secrets"],
      ...["--exclude", "node_modules", "--exclude", ".next*", "--exclude", "*.test.ts"],
      ...["src", "scripts", "next.config.ts"],
    ]);
}

console.log("\n── Výsledok ──");
for (const [name, status, why] of results)
  console.log(`${status === "ok" ? "✓" : status === "skipped" ? "–" : "✗"} ${name}${why ? ` (${why})` : ""}`);
process.exit(results.some(([, s]) => s === "FAIL") ? 1 : 0);
