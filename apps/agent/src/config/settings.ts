import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { Logger } from "../log";
import { DEFAULT_WINDOWS_LOCKFILE } from "../platform/types";

export const Settings = z.object({
  phonePort: z.number().int().min(1).max(65535).default(8765),
  controlPort: z.number().int().min(1).max(65535).default(8766),
  lockfilePath: z.string().min(1).default(DEFAULT_WINDOWS_LOCKFILE),
  // the game's Live Client Data API; the game fixes it at 2999, tests move it
  gamePort: z.number().int().min(1).max(65535).default(2999),
  // overrides the address put in the pairing QR (a Tailscale address, a tunnel); ws:// or wss://
  publicUrl: z.string().regex(/^wss?:\/\//).optional(),
  // address picked in the desktop app; ignored once this PC no longer has it, so a changed IP can't stick
  pairingUrl: z.string().regex(/^wss?:\/\//).optional(),
  // browser origins allowed to call the control API (empty: any request carrying an Origin is rejected)
  controlAllowedOrigins: z.array(z.string()).default([]),
});
export type Settings = z.infer<typeof Settings>;

export const defaultSettings = (): Settings => Settings.parse({});

// a missing or broken config file never stops the agent: defaults apply and the problem is logged
export async function loadSettings(configDir: string, logger: Logger): Promise<Settings> {
  const file = Bun.file(join(configDir, "config.json"));
  if (!(await file.exists())) return defaultSettings();
  try {
    const parsed = Settings.safeParse(JSON.parse(await file.text()));
    if (parsed.success) return parsed.data;
    logger.warn("config.json is invalid, using defaults", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  } catch (err) {
    logger.warn("config.json could not be read, using defaults", String(err));
  }
  return defaultSettings();
}

// keeps every other key the user wrote; refuses to overwrite a file it can't parse
export async function savePairingUrl(configDir: string, url: string | undefined): Promise<void> {
  const path = join(configDir, "config.json");
  const text = await readFile(path, "utf8").catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return "{}";
    throw err;
  });
  const next = { ...(JSON.parse(text) as object), pairingUrl: url };
  await mkdir(configDir, { recursive: true, mode: 0o700 });
  await writeFile(`${path}.tmp`, JSON.stringify(next, null, 2));
  await rename(`${path}.tmp`, path);
}
