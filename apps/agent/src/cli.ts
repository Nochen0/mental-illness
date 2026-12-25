import type { PairingPayload } from "@mental-illness/protocol";
import type { Settings } from "./config/settings";
import { AgentNotRunningError, controlClient } from "./controlClient";

export type Parsed =
  | { command: "run"; debug: boolean; exitWithParent: boolean }
  | { command: "pair" | "status" | "reset"; yes: boolean }
  | { command: "help" }
  | { command: "error"; message: string };

export const USAGE = `lol-remote agent

  run                         start the agent (default)   [--debug]
  pair                        open a pairing window and show the QR code
  status                      show what the running agent is doing
  reset                       revoke every paired device   [--yes]
`;

export function parseArgs(argv: string[]): Parsed {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const words = argv.filter((a) => !a.startsWith("--"));
  const known = new Set(["--debug", "--yes", "--help", "--exit-with-parent"]);
  const unknown = [...flags].find((f) => !known.has(f));
  if (unknown) return { command: "error", message: `unknown option ${unknown}` };
  if (flags.has("--help")) return { command: "help" };
  const yes = flags.has("--yes");
  const [command = "run"] = words;
  switch (command) {
    case "run":
      return { command: "run", debug: flags.has("--debug"), exitWithParent: flags.has("--exit-with-parent") };
    case "pair":
    case "status":
    case "reset":
      return { command, yes };
    case "help":
      return { command: "help" };
    default:
      return { command: "error", message: `unknown command ${command}` };
  }
}

export type CliEnv = {
  configDir: string;
  settings: Settings;
  out(line: string): void;
  err(line: string): void;
  confirm(question: string): Promise<boolean>;
};

type PairingReply = { expiresAt: number; url: string; candidates: string[]; qrAscii: string; payload: PairingPayload };
type StatusReply = { lcu: string; phase: string; phonePort: number; addresses: string[]; pairing: { open: boolean; expiresAt: number | null }; deviceCount: number };

// returns the process exit code
export async function runCli(parsed: Exclude<Parsed, { command: "run" }>, env: CliEnv): Promise<number> {
  if (parsed.command === "help") {
    env.out(USAGE);
    return 0;
  }
  if (parsed.command === "error") {
    env.err(`${parsed.message}\n\n${USAGE}`);
    return 2;
  }
  try {
    switch (parsed.command) {
      case "pair":
        return await pair(env);
      case "status":
        return await status(env);
      case "reset":
        return await reset(env, parsed.yes);
    }
  } catch (err) {
    env.err(err instanceof AgentNotRunningError ? err.message : `failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

async function pair(env: CliEnv): Promise<number> {
  const info = await controlClient(env.configDir, env.settings.controlPort).post<PairingReply>("/pairing");
  env.out(info.qrAscii);
  env.out(`Scan with the phone app. Address: ${info.url}`);
  const others = info.candidates.filter((c) => c !== info.url);
  if (others.length > 0) env.out(`Other addresses this PC has: ${others.join(", ")}  (set publicUrl in config.json to use one)`);
  env.out(`Valid until ${new Date(info.expiresAt).toLocaleTimeString()}, works once.`);
  env.out(`\nCan't scan? Paste this code into the app:\n${JSON.stringify(info.payload)}`);
  return 0;
}

async function status(env: CliEnv): Promise<number> {
  const s = await controlClient(env.configDir, env.settings.controlPort).get<StatusReply>("/status");
  env.out(`League client: ${s.lcu}`);
  env.out(`Game phase:    ${s.phase}`);
  env.out(`Phone port:    ${s.phonePort}  (${s.addresses.join(", ") || "no LAN address found"})`);
  env.out(`Paired phones: ${s.deviceCount}`);
  env.out(`Pairing:       ${s.pairing.open && s.pairing.expiresAt ? `open until ${new Date(s.pairing.expiresAt).toLocaleTimeString()}` : "closed"}`);
  return 0;
}

async function reset(env: CliEnv, yes: boolean): Promise<number> {
  const client = controlClient(env.configDir, env.settings.controlPort);
  const { deviceCount } = await client.get<StatusReply>("/status");
  if (!yes && !(await env.confirm(`Revoke all ${deviceCount} paired device(s)? They will have to pair again.`))) {
    env.out("Nothing changed.");
    return 1;
  }
  const { revoked } = await client.post<{ revoked: number }>("/reset");
  env.out(`Revoked ${revoked} device(s) and closed the pairing window.`);
  return 0;
}
