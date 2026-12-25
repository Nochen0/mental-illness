import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { RIOT_DISCLAIMER } from "@mental-illness/protocol";
import { PortInUseError, createAgent } from "./agent";
import { bunRunner } from "./autostart";
import { parseArgs, runCli } from "./cli";
import { resolveConfigDir } from "./config/paths";
import { loadSettings } from "./config/settings";
import { controlClient } from "./controlClient";
import { DebugDump } from "./debugDump";
import { FileLogger, teeLogger } from "./fileLogger";
import { recordGameApi } from "./game/debugRecorder";
import { consoleLogger } from "./log";
import { realPlatform } from "./platform/real";

const parsed = parseArgs(Bun.argv.slice(2));
const configDir = resolveConfigDir(process.env, process.platform, homedir());
const settings = { ...(await loadSettings(configDir, consoleLogger)) };
// development override: point the agent at the mock's lockfile
if (process.env.LOL_REMOTE_LOCKFILE) settings.lockfilePath = process.env.LOL_REMOTE_LOCKFILE;

if (parsed.command !== "run") {
  const code = await runCli(parsed, {
    configDir,
    settings,
    out: (l) => console.log(l),
    err: (l) => console.error(l),
    confirm: async (q) => {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await rl.question(`${q} [y/N] `);
      rl.close();
      return /^y(es)?$/i.test(answer.trim());
    },
    platform: process.platform,
    exePath: process.execPath,
    runCommand: bunRunner,
  });
  process.exit(code);
}

const logPath = join(configDir, "agent.log");
const logger = teeLogger(consoleLogger, new FileLogger(logPath, undefined, parsed.debug ? "debug" : "info"));
const dump = parsed.debug ? new DebugDump(join(configDir, "debug")) : null;

let agent;
try {
  agent = await createAgent({ platform: realPlatform, configDir, settings, logger, hooks: dump?.hooks });
} catch (err) {
  if (!(err instanceof PortInUseError)) throw err;
  const running = await controlClient(configDir, settings.controlPort).get("/status").then(() => true, () => false);
  console.error(
    running
      ? "The agent is already running. Use `status` or `pair` to talk to it."
      : `Port ${err.port} is in use by something else. Change controlPort/phonePort in ${join(configDir, "config.json")}.`,
  );
  process.exit(1);
}

console.log(`\n${RIOT_DISCLAIMER}\n`);
console.log(`log file: ${logPath}`);
if (dump) console.log(`debug dump (redacted, private): ${dump.path}`);
console.log(`phone server on port ${agent.phonePort}, control API on 127.0.0.1:${agent.controlPort}`);
if (agent.firstRunPairing) {
  console.log(`\nScan to pair (valid until ${new Date(agent.firstRunPairing.expiresAt).toLocaleTimeString()}):\n`);
  console.log(agent.firstRunPairing.qrAscii);
  console.log(`address: ${agent.firstRunPairing.url}`);
  console.log(`\nCan't scan? Paste this code into the app:\n${JSON.stringify(agent.firstRunPairing.payload)}`);
}
if (parsed.debug) {
  const recorder = recordGameApi(agent.store, logger);
  process.stdin.on("data", recorder.mark);
}
const shutdown = () => void agent.stop().then(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
// the desktop app holds the other end of stdin: it closes however the app dies, so no agent is left behind
if (parsed.exitWithParent) process.stdin.on("end", shutdown).resume();
