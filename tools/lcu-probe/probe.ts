import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HELP = `lcu-probe: read-only League client (LCU) recorder.

  bun probe.ts [--lockfile <path>] [--out <dir>] [--no-redact] [--all-events]

  --lockfile   default C:\\Riot Games\\League of Legends\\lockfile (required off Windows)
  --out        output dir (default ./probe-output/<timestamp>)
  --no-redact  keep summoner names/ids in the output (default: hashed)
  --all-events record every event body, not just the relevant plugins

Only GET requests are sent. Ctrl+C writes summary.json and exits.`;

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(HELP);
  process.exit(0);
}
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const has = (name: string) => args.includes(`--${name}`);

const WIN_LOCKFILE = "C:\\Riot Games\\League of Legends\\lockfile";
const lockfilePath = opt("lockfile") ?? (process.platform === "win32" ? WIN_LOCKFILE : undefined);
const redact = !has("no-redact");
const allEvents = has("all-events");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = opt("out") ?? join("probe-output", stamp);
mkdirSync(outDir, { recursive: true });

const RELEVANT = /^\/(lol-champ-select|lol-champ-select-legacy|lol-gameflow|lol-matchmaking|lol-perks|lol-lobby|lol-lobby-team-builder|lol-loadouts|lol-inventory)\b/;
const PII_KEYS = new Set([
  "puuid", "summonerId", "accountId", "gameName", "tagLine", "summonerName", "displayName",
  "internalName", "obfuscatedSummonerId", "obfuscatedPuuid", "playerName",
]);

const START_SNAPSHOT = [
  "/lol-gameflow/v1/gameflow-phase",
  "/lol-gameflow/v1/session",
  "/lol-matchmaking/v1/ready-check",
  "/lol-lobby/v1/lobby",
  "/lol-champ-select/v1/session",
  "/lol-champions/v1/owned-champions-minimal",
  "/lol-perks/v1/pages",
  "/lol-perks/v1/currentpage",
];
const CHAMP_SELECT_SNAPSHOT = [
  "/lol-champ-select/v1/session",
  "/lol-champ-select/v1/session/timer",
  "/lol-champ-select/v1/session/my-selection",
  "/lol-champ-select/v1/pickable-champion-ids",
  "/lol-champ-select/v1/bannable-champion-ids",
  "/lol-champ-select/v1/disabled-champion-ids",
  "/lol-loadouts/v4/loadouts/scope/account",
  "/lol-inventory/v2/inventory/WARD_SKIN",
  "/lol-game-data/assets/v1/ward-skins.json",
  "/lol-gameflow/v1/session",
];
const LISTS_SNAPSHOT = [
  "/lol-champ-select/v1/pickable-champion-ids",
  "/lol-champ-select/v1/bannable-champion-ids",
  "/lol-champ-select/v1/session",
];

type Creds = { port: string; password: string; source: string };

const SECRET_KEY = /jwt|token|secret|password|authorization|claim/i;
const JWT_RE = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
// secrets are stripped even with --no-redact; the lockfile password must never reach disk
let knownSecret = "";

const hashId = (v: unknown) => "h:" + createHash("sha256").update(String(v)).digest("hex").slice(0, 8);
function scrubString(s: string): string {
  let out = s.replace(JWT_RE, "[jwt]");
  if (knownSecret) out = out.split(knownSecret).join("[secret]");
  // puuids show up inside URIs and token claims, not only under PII_KEYS
  return redact ? out.replace(UUID_RE, (m) => hashId(m)) : out;
}
function scrub(value: unknown): unknown {
  if (typeof value === "string") return scrubString(value);
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY.test(k) && v !== null && v !== "" && typeof v !== "object") out[k] = "[secret]";
      else if (redact && PII_KEYS.has(k) && v !== null && v !== "" && typeof v !== "object") out[k] = hashId(v);
      else out[k] = scrub(v);
    }
    return out;
  }
  return value;
}

const eventsFile = join(outDir, "events.jsonl");
const restFile = join(outDir, "rest.jsonl");
const logLine = (file: string, rec: Record<string, unknown>) =>
  appendFileSync(file, JSON.stringify({ t: new Date().toISOString(), ...(scrub(rec) as object) }) + "\n");

const counts: Record<string, number> = {};
const restLatest: Record<string, number | string> = {};
const phases: { t: string; phase: string }[] = [];
const notes: string[] = [];
let framesLogged = 0;
let connections = 0;

function writeSummary() {
  writeFileSync(
    join(outDir, "summary.json"),
    JSON.stringify({ redacted: redact, connections, phases, eventCounts: counts, restLatestStatus: restLatest, notes }, null, 2),
  );
}

async function readCreds(): Promise<Creds | null> {
  if (lockfilePath && existsSync(lockfilePath)) {
    // password may in theory contain ':', so take the ends and join the middle
    const parts = readFileSync(lockfilePath, "utf8").trim().split(":");
    if (parts.length >= 5) {
      return { port: parts[2]!, password: parts.slice(3, -1).join(":"), source: "lockfile" };
    }
  }
  if (process.platform === "win32") {
    const ps = Bun.spawnSync([
      "powershell", "-NoProfile", "-Command",
      "Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine",
    ]);
    const cmd = ps.stdout.toString();
    const port = /--app-port=(\d+)/.exec(cmd)?.[1];
    const password = /--remoting-auth-token=([\w-]+)/.exec(cmd)?.[1];
    if (port && password) return { port, password, source: "cmdline" };
  }
  return null;
}

async function get(creds: Creds, path: string, label: string): Promise<unknown> {
  const started = performance.now();
  try {
    const res = await fetch(`https://127.0.0.1:${creds.port}${path}`, {
      method: "GET",
      headers: { Authorization: "Basic " + Buffer.from(`riot:${creds.password}`).toString("base64") },
      tls: { rejectUnauthorized: false },
    } as RequestInit);
    const text = await res.text();
    let body: unknown = text;
    try { body = JSON.parse(text); } catch {}
    restLatest[path] = res.status;
    logLine(restFile, { label, path, status: res.status, ms: Math.round(performance.now() - started), body });
    return res.ok ? body : undefined;
  } catch (err) {
    restLatest[path] = `error: ${(err as Error).message}`;
    logLine(restFile, { label, path, error: (err as Error).message });
    return undefined;
  }
}

async function saveRaw(creds: Creds, path: string, file: string) {
  try {
    const res = await fetch(`https://127.0.0.1:${creds.port}${path}`, {
      method: "GET",
      headers: { Authorization: "Basic " + Buffer.from(`riot:${creds.password}`).toString("base64") },
      tls: { rejectUnauthorized: false },
    } as RequestInit);
    const text = await res.text();
    writeFileSync(join(outDir, file), text);
    notes.push(`${path} -> ${res.status}, ${text.length} bytes saved to ${file}`);
  } catch (err) {
    notes.push(`${path} failed: ${(err as Error).message}`);
  }
}

const snapshot = (creds: Creds, paths: string[], label: string) =>
  Promise.all(paths.map((p) => get(creds, p, label)));

let docsSaved = false;
let lastPhase = "";
let lastActionSig = "";
let lastSessionCompare = 0;

function inProgressSignature(session: any): string {
  try {
    return JSON.stringify(
      (session.actions ?? []).flat().filter((a: any) => a?.isInProgress).map((a: any) => [a.id, a.type, a.actorCellId]),
    );
  } catch {
    return "";
  }
}

function handleFrame(creds: Creds, raw: string) {
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    logLine(eventsFile, { kind: "unparsed", raw: raw.slice(0, 2000) });
    return;
  }
  if (framesLogged < 5) {
    framesLogged++;
    logLine(eventsFile, { kind: "frame-first", frame: msg });
  }
  if (!Array.isArray(msg) || msg[0] !== 8 || msg[1] !== "OnJsonApiEvent" || typeof msg[2] !== "object" || !msg[2]) {
    logLine(eventsFile, { kind: "other-frame", frame: msg });
    return;
  }
  const { uri, eventType, data } = msg[2] as { uri: string; eventType: string; data: any };
  const key = scrubString(`${eventType} ${uri}`);
  counts[key] = (counts[key] ?? 0) + 1;
  if (!allEvents && !RELEVANT.test(uri)) return;
  logLine(eventsFile, { kind: "event", uri, eventType, data });

  if (uri === "/lol-gameflow/v1/gameflow-phase" && typeof data === "string" && data !== lastPhase) {
    lastPhase = data;
    phases.push({ t: new Date().toISOString(), phase: data });
    console.log(`phase -> ${data}`);
    if (data === "ChampSelect") void snapshot(creds, CHAMP_SELECT_SNAPSHOT, "phase:ChampSelect");
    if (data === "ReadyCheck") void get(creds, "/lol-matchmaking/v1/ready-check", "phase:ReadyCheck");
  }

  if (uri === "/lol-champ-select/v1/session" && eventType !== "Delete" && data) {
    const sig = inProgressSignature(data);
    if (sig !== lastActionSig) {
      lastActionSig = sig;
      void snapshot(creds, LISTS_SNAPSHOT, "action-changed");
    } else if (Date.now() - lastSessionCompare > 10_000) {
      // compare REST against event payload to see if they differ
      lastSessionCompare = Date.now();
      void get(creds, "/lol-champ-select/v1/session", "periodic-compare");
    }
  }
}

function connect(creds: Creds): Promise<void> {
  return new Promise((resolve) => {
    const ws = new WebSocket(`wss://127.0.0.1:${creds.port}/`, {
      headers: { Authorization: "Basic " + Buffer.from(`riot:${creds.password}`).toString("base64") },
      tls: { rejectUnauthorized: false },
    } as any);
    ws.onopen = () => {
      connections++;
      console.log("websocket open, subscribing to OnJsonApiEvent");
      ws.send(JSON.stringify([5, "OnJsonApiEvent"]));
      logLine(eventsFile, { kind: "ws-open" });
    };
    ws.onmessage = (e) => handleFrame(creds, typeof e.data === "string" ? e.data : Buffer.from(e.data as ArrayBuffer).toString());
    ws.onerror = () => logLine(eventsFile, { kind: "ws-error" });
    ws.onclose = (e) => {
      logLine(eventsFile, { kind: "ws-close", code: e.code });
      resolve();
    };
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

process.on("SIGINT", () => {
  writeSummary();
  console.log(`\nwrote ${outDir}`);
  process.exit(0);
});
setInterval(writeSummary, 30_000);

console.log(`lcu-probe writing to ${outDir} (redact=${redact})`);
let waitingLogged = false;
for (;;) {
  const creds = await readCreds();
  if (!creds) {
    if (!waitingLogged) console.log("waiting for the League client...");
    waitingLogged = true;
    await sleep(3000);
    continue;
  }
  waitingLogged = false;
  knownSecret = creds.password;
  console.log(`credentials via ${creds.source}, port ${creds.port}`);
  const phase = await get(creds, "/lol-gameflow/v1/gameflow-phase", "connect-check");
  if (phase === undefined) {
    notes.push("connect check failed; re-reading credentials");
    await sleep(3000);
    continue;
  }
  if (!docsSaved) {
    docsSaved = true;
    await saveRaw(creds, "/swagger/v3/openapi.json", "openapi.json");
    await saveRaw(creds, "/help", "help.json");
  }
  await snapshot(creds, START_SNAPSHOT, "start");
  await connect(creds);
  await sleep(2000);
}
