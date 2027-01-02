import { File, Paths } from "expo-file-system";
import { create } from "zustand";
import { parseStored } from "./normalize";

// Settings that belong to this phone only; PC-side settings live in the agent's PcPrefs (see usePcPrefs).
export type LocalPrefs = {
  keepScreenOn: boolean;
  turnVibration: boolean;
  matchFoundAlerts: boolean;
  gameLoadedAlerts: boolean;
};

const DEFAULTS: LocalPrefs = { keepScreenOn: true, turnVibration: true, matchFoundAlerts: true, gameLoadedAlerts: true };
const file = () => new File(Paths.document, "local-prefs.json");

// read synchronously so the very first render and the first alert already use the saved values
const load = (): LocalPrefs => {
  try {
    const f = file();
    return f.exists ? parseStored(DEFAULTS, f.textSync()) : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
};

const save = (prefs: LocalPrefs) => {
  try {
    const f = file();
    f.create({ overwrite: true });
    f.write(JSON.stringify(prefs));
  } catch {
    // a failed write only means the choice is forgotten on restart
  }
};

type Store = LocalPrefs & { set: (patch: Partial<LocalPrefs>) => void };

export const useLocalPrefs = create<Store>((set, get) => ({
  ...load(),
  set: (patch) => {
    set(patch);
    const { set: _, ...prefs } = get();
    save(prefs);
  },
}));
