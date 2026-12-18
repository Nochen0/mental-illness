import type { Platform } from "../platform/types";

export type Credentials = { port: number; password: string; source: "lockfile" | "commandLine" };

const validPort = (n: number) => Number.isInteger(n) && n > 0 && n <= 65535;

// name:pid:port:password:protocol
export function parseLockfile(text: string): Credentials | null {
  const parts = text.trim().split(":");
  if (parts.length < 5 || parts.at(-1) !== "https") return null;
  const port = Number(parts[2]);
  const password = parts.slice(3, -1).join(":");
  if (!validPort(port) || password === "") return null;
  return { port, password, source: "lockfile" };
}

export function parseCommandLine(commandLine: string): Credentials | null {
  const port = Number(/--app-port=(\d+)/.exec(commandLine)?.[1]);
  const password = /--remoting-auth-token=([\w-]+)/.exec(commandLine)?.[1];
  if (!validPort(port) || !password) return null;
  return { port, password, source: "commandLine" };
}

export async function discoverCredentials(platform: Platform, lockfilePath: string): Promise<Credentials | null> {
  const lockfile = await platform.readTextFile(lockfilePath);
  const fromLockfile = lockfile === null ? null : parseLockfile(lockfile);
  if (fromLockfile) return fromLockfile;
  const commandLine = await platform.leagueClientCommandLine();
  return commandLine === null ? null : parseCommandLine(commandLine);
}
