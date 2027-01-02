import { create } from "zustand";

// A store, because champ select decides when to flash and the shell draws it over the whole screen.
export const useTurnFlash = create(() => ({ on: false }));
