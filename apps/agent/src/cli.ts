import type { PairingPayload } from "@mental-illness/protocol";
import type { Settings } from "./config/settings";
import { addArgs, deleteArgs, displayCommand, isCompiledExe, launchCommand, queryArgs, type CommandRunner } from "./autostart";
import { AgentNotRunningError, controlClient } from "./controlClient";

export type Parsed =
  | { command: "run"; debug: boolean; exitWithParent: boolean }
  | { command: "pair" | "status" | "reset"; yes: boolean }
  | { command: "autostart"; action: "enable" | "disable" | "status"; yes: boolean }
  | { command: "help" }
  | { command: "error"; message: string };

export const USAGE = `lol-remote agent

  run                         start the agent (default)   [--debug]
  pair                        open a pairing window and show the QR code
  status                      show what the running agent is doing
  reset                       revoke every paired device   [--yes]
  autostart enable|disable    start the agent at Windows login   [--yes]
  autostart status            show whether autostart is set
`;

export function parseArgs(argv: string[]): Parsed {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  const words = argv.filter((a) => !a.startsWith("--"));
  const known = new Set(["--debug", "--yes", "--help", "--exit-with-parent"]);
  const unknown = [...flags].find((f) => !known.has(f));
  if (unknown) return { command: "error", message: `unknown option ${unknown}` };
  if (flags.has("--help")) return { command: "help" };
  const yes = flags.has("--yes");
  const [command = "run", sub] = words;
  switch (command) {
    case "run":
      return { command: "run", debug: flags.has("--debug"), exitWithParent: flags.has("--exit-with-parent") };
    case "pair":
    case "status":
    case "reset":
      return { command, yes };
    case "help":
      return { command: "help" };
    case "autostart":
      if (sub === "enable" || sub === "disable" || sub === "status") return { command: "autostart", action: sub, yes };
      return { command: "error", message: "autostart needs enable, disable or status" };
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
  platform: NodeJS.Platform;
  exePath: string;
  runCommand: CommandRunner;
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
      case "autostart":
        return await autostart(env, parsed.action, parsed.yes);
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

async function autostart(env: CliEnv, action: "enable" | "disable" | "status", yes: boolean): Promise<number> {
  if (env.platform !== "win32") {
    env.err("autostart only exists on Windows.");
    return 1;
  }
  if (action === "status") {
    const res = await env.runCommand(queryArgs());
    env.out(res.code === 0 ? `Autostart is on:\n${res.stdout.trim()}` : "Autostart is off.");
    return 0;
  }
  if (action === "enable" && !isCompiledExe(env.exePath)) {
    env.err(`${env.exePath} is not the compiled agent; run this from agent.exe.`);
    return 1;
  }
  const args = action === "enable" ? addArgs(env.exePath) : deleteArgs();
  env.out(action === "enable" ? `This will make Windows start the agent at your login by running:\n  ${launchCommand(env.exePath)}` : "This will stop Windows starting the agent at your login.");
  env.out(`It changes one value in the current user's registry (no admin needed):\n  ${displayCommand(args)}`);
  if (!yes && !(await env.confirm("Go ahead?"))) {
    env.out("Nothing changed.");
    return 1;
  }
  const res = await env.runCommand(args);
  if (res.code !== 0) {
    env.err(`reg failed (${res.code}): ${(res.stderr || res.stdout).trim()}`);
    return 1;
  }
  env.out(action === "enable" ? "Autostart enabled." : "Autostart disabled.");
  return 0;
}
