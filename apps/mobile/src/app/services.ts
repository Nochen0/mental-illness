import * as Device from "expo-device";
import { ChampionDirectory } from "../champions/directory";
import { Session } from "../connection/session";
import { championFileCache, rolesFileCache } from "../storage/championFileCache";
import { secureCredentialStore } from "../storage/secureCredentialStore";

// One session and one champion directory for the whole app.
export const session = new Session({
  store: secureCredentialStore,
  deviceName: (Device.deviceName ?? Device.modelName ?? "phone").slice(0, 64),
});

export const directory = new ChampionDirectory({
  storage: championFileCache,
  rolesStorage: rolesFileCache,
  fetch: (url) => fetch(url),
});
