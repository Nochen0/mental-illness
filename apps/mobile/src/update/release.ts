export type Release = { version: string; notes: string; size: number; url: string };

export function isNewer(version: string, than: string): boolean {
  const [a, b] = [version, than].map((v) => v.split(".").map(Number));
  for (let i = 0; i < Math.max(a!.length, b!.length); i++) {
    const diff = (a![i] ?? 0) - (b![i] ?? 0);
    if (diff) return diff > 0;
  }
  return false;
}

type GitHubRelease = { tag_name?: unknown; body?: unknown; assets?: { name?: unknown; size?: unknown; browser_download_url?: unknown }[] };

// null for anything without an APK to install
export function parseRelease(json: unknown): Release | null {
  const { tag_name, body, assets } = (json ?? {}) as GitHubRelease;
  const apk = assets?.find((a) => typeof a.name === "string" && a.name.endsWith(".apk"));
  if (typeof tag_name !== "string" || !/^\d+(\.\d+)*$/.test(tag_name)) return null;
  if (typeof apk?.size !== "number" || typeof apk.browser_download_url !== "string") return null;
  return { version: tag_name, notes: typeof body === "string" ? body : "", size: apk.size, url: apk.browser_download_url };
}
