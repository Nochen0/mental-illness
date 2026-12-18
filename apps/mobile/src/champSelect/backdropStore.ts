import { create } from "zustand";

// The splash behind the top of the screen. Champ select sets it; the app shell draws it behind the status bar
// and connection bar, which are outside the champ select screen.
type BackdropState = { url: string | null; greyed: boolean; set: (url: string | null, greyed: boolean) => void };

export const useBackdrop = create<BackdropState>((set) => ({ url: null, greyed: false, set: (url, greyed) => set({ url, greyed }) }));
