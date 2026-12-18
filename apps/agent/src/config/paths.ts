import path from "node:path";

export const CONFIG_DIR_NAME = "lol-remote";

// %APPDATA%\lol-remote on Windows, ~/.config/lol-remote on Linux (XDG_CONFIG_HOME is honoured)
export function resolveConfigDir(env: Record<string, string | undefined>, platform: NodeJS.Platform, home: string): string {
  const override = env.LOL_REMOTE_CONFIG_DIR;
  if (override) return override;
  if (platform === "win32") return path.win32.join(env.APPDATA || path.win32.join(home, "AppData", "Roaming"), CONFIG_DIR_NAME);
  return path.posix.join(env.XDG_CONFIG_HOME || path.posix.join(home, ".config"), CONFIG_DIR_NAME);
}
