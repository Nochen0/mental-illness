// Keeps a stored value only where its type matches the default's, so old, foreign or hand-broken files never crash and new keys get their defaults.
export function withDefaults<T>(defaults: T, raw: unknown): T {
  if (typeof defaults !== "object" || defaults === null || Array.isArray(defaults)) {
    return typeof raw === typeof defaults ? (raw as T) : defaults;
  }
  const source = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(defaults)) out[key] = withDefaults(value, source[key]);
  return out as T;
}

export function parseStored<T>(defaults: T, text: string | null): T {
  if (!text) return defaults;
  try {
    return withDefaults(defaults, JSON.parse(text));
  } catch {
    return defaults;
  }
}
