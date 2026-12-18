import type { Platform } from "./types";

const POWERSHELL_QUERY = "Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine";

export const realPlatform: Platform = {
  async readTextFile(path) {
    try {
      const file = Bun.file(path);
      return (await file.exists()) ? await file.text() : null;
    } catch {
      return null;
    }
  },

  // wmic is deprecated on current Windows, so this goes through PowerShell
  async leagueClientCommandLine() {
    if (process.platform !== "win32") return null;
    try {
      const proc = Bun.spawn(["powershell", "-NoProfile", "-Command", POWERSHELL_QUERY], {
        stdout: "pipe",
        stderr: "ignore",
        signal: AbortSignal.timeout(5000),
      });
      const out = await new Response(proc.stdout).text();
      return out.trim() === "" ? null : out;
    } catch {
      return null;
    }
  },
};
