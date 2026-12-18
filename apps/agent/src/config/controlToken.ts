import { randomBytes } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export const controlTokenPath = (configDir: string): string => join(configDir, "control-token");

// the token the control API requires; kept in a file only the current user can read so a web page cannot get at it
export async function loadOrCreateControlToken(configDir: string): Promise<string> {
  const path = controlTokenPath(configDir);
  try {
    const existing = (await readFile(path, "utf8")).trim();
    if (existing.length >= 32) return existing;
  } catch {
    // not there yet
  }
  const token = randomBytes(32).toString("base64url");
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, token, { mode: 0o600 });
  await chmod(path, 0o600).catch(() => {});
  return token;
}
