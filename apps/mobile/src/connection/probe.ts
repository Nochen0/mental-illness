// Whether a PC's agent answers at all. Any HTTP reply counts (the agent serves 404 on plain requests); no login is
// needed, so it works for PCs the phone is not connected to.
export async function probePc(wsUrl: string, timeoutMs = 2500, fetchFn: typeof fetch = fetch): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetchFn(wsUrl.replace(/^ws/, "http"), { method: "GET", signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
