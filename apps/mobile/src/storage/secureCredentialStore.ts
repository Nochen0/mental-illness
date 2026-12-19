import * as SecureStore from "expo-secure-store";
import type { CredentialStore, PairingBook, StoredPairing } from "../connection/session";

const KEY = "pairings";
// Before several PCs were supported, a single pairing was stored under this key.
const LEGACY_KEY = "pairing";

const isPairing = (v: unknown): v is StoredPairing =>
  typeof v === "object" && v !== null && ["url", "deviceId", "token"].every((k) => typeof (v as Record<string, unknown>)[k] === "string");

const parse = (raw: string | null): unknown => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

// The tokens live in the OS keystore, never in plain storage.
export const secureCredentialStore: CredentialStore = {
  async load(): Promise<PairingBook> {
    const book = parse(await SecureStore.getItemAsync(KEY)) as { active?: unknown; items?: unknown } | null;
    if (book && Array.isArray(book.items)) {
      const items = book.items.filter(isPairing);
      return { active: typeof book.active === "string" ? book.active : null, items };
    }
    const legacy = parse(await SecureStore.getItemAsync(LEGACY_KEY));
    if (!isPairing(legacy)) return { active: null, items: [] };
    const migrated = { active: legacy.deviceId, items: [legacy] };
    await SecureStore.setItemAsync(KEY, JSON.stringify(migrated));
    await SecureStore.deleteItemAsync(LEGACY_KEY);
    return migrated;
  },
  save: (book) => SecureStore.setItemAsync(KEY, JSON.stringify(book)),
};
