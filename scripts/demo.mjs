/**
 * One command for a meeting: `npm run demo`. Also the first thing a stranger runs after downloading the repository,
 * so it installs the packages when they are missing and explains in plain words what is wrong.
 * Fresh demo data in .meeting-data/ (your .demo-data/ stays untouched), production server, demo guide on.
 * The build lives in .next-demo/, so `npm run dev` and the e2e tests never overwrite it. It is made on the
 * first run, reused while the code stays the same (no internet needed) and rebuilt after a code change.
 * DEMO_PORT + DEMO_NAME start a second, separate copy (own build and data) next to a running one.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";

const PORT = Number(process.env.DEMO_PORT ?? 3130);
const NAME = process.env.DEMO_NAME ? `-${process.env.DEMO_NAME}` : "";
const DIST = `.next-demo${NAME}`;
const DATA = `.meeting-data${NAME}`;
const buildOnly = process.argv.includes("--build");

function stop(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

// same range as "engines" in package.json
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12) || major === 23 || major === 25)
  stop(`Máš Node.js ${process.versions.node}, treba verziu 24. Stiahni ju z https://nodejs.org a skús to znova.`);

/** Before anything else: a second copy on the same port would wipe the data of the one that is already running. */
function portIsFree() {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.listen(PORT, "localhost", () => probe.close(() => resolve(true)));
  });
}
if (!buildOnly && !(await portIsFree()))
  stop(
    `Port ${PORT} je obsadený. Ukážka už asi beží: skús http://localhost:${PORT}, alebo ju v druhom okne vypni (Ctrl+C).`,
  );

// npm writes this file last, so an interrupted install counts as missing
if (!fs.existsSync("node_modules/.package-lock.json")) {
  console.log("Sťahujem balíčky, iba prvýkrát. Trvá to pár minút…");
  const npm = spawnSync("npm ci --no-audit --no-fund", { stdio: "inherit", shell: true });
  if (npm.status !== 0) stop("Balíčky sa nepodarilo stiahnuť. Skontroluj internet a spusti npm run demo znova.");
}

// Empty values win over .env.local: the demo never touches the real database, Supabase, e-mails or the AI API.
const env = {
  ...process.env,
  DATABASE_URL: "",
  DEMO_MODE: "1",
  DEMO_GUIDE: "1",
  DEMO_DATA_DIR: DATA,
  NEXT_DIST_DIR: DIST,
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
  TURNSTILE_SECRET_KEY: "",
  SENTRY_DSN: "",
  RESEND_API_KEY: "",
  DISCORD_WEBHOOK_URL: "",
  ANTHROPIC_API_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
};
const next = "node_modules/next/dist/bin/next";

/** True when anything that goes into the build was changed after it was made. */
function buildIsStale() {
  const built = fs.statSync(`${DIST}/BUILD_ID`, { throwIfNoEntry: false })?.mtimeMs;
  if (!built) return true;
  const inputs = ["next.config.ts", "package-lock.json"];
  for (const dir of ["src", "public"])
    for (const f of fs.readdirSync(dir, { recursive: true })) inputs.push(`${dir}/${f}`);
  return inputs.some((f) => (fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0) > built);
}

if (buildOnly || buildIsStale()) {
  console.log("Pripravujem ukážku, asi minútu alebo dve…");
  const status = spawnSync(process.execPath, [next, "build"], { stdio: "inherit", env }).status ?? 1;
  if (status !== 0) stop("Ukážku sa nepodarilo pripraviť, dôvod je vo výpise vyššie.");
}
if (buildOnly) process.exit(0);

fs.rmSync(DATA, { recursive: true, force: true });
console.log(`\nUkážka beží na http://localhost:${PORT} (Ctrl+C ju vypne)\n`);
// localhost only: demo accounts have no password, so nobody else on the Wi-Fi may open it
const server = spawn(process.execPath, [next, "start", "-p", String(PORT), "-H", "localhost"], {
  stdio: "inherit",
  env,
});
server.on("exit", (code) => process.exit(code ?? 0));
