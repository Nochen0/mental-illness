import * as SecureStore from "expo-secure-store";
import type { CredentialStore, StoredPairing } from "../connection/session";

const KEY = "pairing";

const isPairing = (v: unknown): v is StoredPairing =>
  typeof v === "object" && v !== null && ["url", "deviceId", "token"].every((k) => typeof (v as Record<string, unknown>)[k] === "string");

// The token lives in the OS keystore, never in plain storage.
export const secureCredentialStore: CredentialStore = {
  async load() {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isPairing(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },
  save: (pairing) => SecureStore.setItemAsync(KEY, JSON.stringify(pairing)),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
