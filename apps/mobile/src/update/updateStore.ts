import { nativeApplicationVersion } from "expo-application";
import { AppState } from "react-native";
import { create } from "zustand";
import { downloadApk, installApk, removeDownloads } from "./apk";
import { isNewer, parseRelease, type Release } from "./release";

const LATEST = "https://api.github.com/repos/Nochen0/mental-illness/releases/latest";
// GitHub allows 60 anonymous requests an hour per address
const CHECK_MS = 60 * 60 * 1000;

type Store = {
  release: Release | null;
  dismissed: boolean;
  // 0 to 1 while downloading
  progress: number | null;
  downloaded: boolean;
  error: string | null;
  dismiss: () => void;
  reopen: () => void;
  update: () => Promise<void>;
};

export const useUpdateStore = create<Store>((set, get) => ({
  release: null,
  dismissed: false,
  progress: null,
  downloaded: false,
  error: null,
  dismiss: () => set({ dismissed: true }),
  reopen: () => set({ dismissed: false }),
  update: async () => {
    const { release, progress } = get();
    if (!release || progress !== null) return;
    set({ progress: 0, error: null });
    try {
      const file = await downloadApk(release, (fraction) => set({ progress: fraction }));
      set({ progress: null, downloaded: true });
      // "Maybe later" during the download also holds back the installer
      if (!get().dismissed) await installApk(file);
    } catch {
      set({ progress: null, downloaded: false, error: "The update didn't download or open. Try again." });
    }
  },
}));

let checkedAt = 0;

async function check(): Promise<void> {
  if (Date.now() - checkedAt < CHECK_MS) return;
  try {
    const response = await fetch(LATEST);
    if (!response.ok) return;
    const release = parseRelease(await response.json());
    checkedAt = Date.now();
    if (!release || !nativeApplicationVersion) return;
    if (!isNewer(release.version, nativeApplicationVersion)) return removeDownloads();
    if (release.version !== useUpdateStore.getState().release?.version) useUpdateStore.setState({ release, dismissed: false, downloaded: false, error: null });
  } catch {
    // being offline is normal; the next check retries
  }
}

export function startUpdateChecks(): () => void {
  // dev builds are signed with another key, so a release can't install over them
  if (__DEV__) return () => {};
  void check();
  const timer = setInterval(check, CHECK_MS);
  const sub = AppState.addEventListener("change", (state) => state === "active" && void check());
  return () => {
    clearInterval(timer);
    sub.remove();
  };
}
