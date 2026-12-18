// The player's key bindings for the two summoner spell slots, from /lol-game-settings/v1/input-settings.
// The payload's shape has not been seen on a real client. We look for the two events by exact name anywhere in the body and
// read a value like "[D]" or "[Ctrl][D]"; anything we do not recognise is "unknown" (null), never a guess.
type Keys = [string | null, string | null];

const SLOT_EVENTS = ["evtcastavatarspell1", "evtcastavatarspell2"];

function find(node: unknown, event: string, depth = 0): unknown {
  if (depth > 4 || typeof node !== "object" || node === null) return undefined;
  for (const [key, value] of Object.entries(node)) {
    if (key.toLowerCase() === event) return value;
  }
  for (const value of Object.values(node)) {
    const found = find(value, event, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

function readBinding(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const keys = [...value.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!.trim()).filter(Boolean);
  if (keys.length === 0 || keys.some((k) => /unbound|none/i.test(k))) return null;
  return keys.join("+");
}

export function translateSpellKeys(raw: unknown): Keys {
  return [readBinding(find(raw, SLOT_EVENTS[0]!)), readBinding(find(raw, SLOT_EVENTS[1]!))];
}
