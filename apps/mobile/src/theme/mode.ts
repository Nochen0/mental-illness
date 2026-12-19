import { create } from "zustand";
import { colors } from "./tokens";

// Draft mode drives the whole screen's colour: the ban phase is red, the pick phase is hextech blue, anything else keeps the base theme.
export type DraftMode = "ban" | "pick" | null;

export type Palette = {
  bg: string;
  panel: string;
  panel2: string;
  line: string;
  lineHi: string;
  dim: string;
  // outlines and highlights that name the mode (dock border, selected tile, empty ban icon box)
  mode: string;
  modeBg: string;
  accent: string;
  accentText: string;
  // the lit top of the screen background
  glow: string | null;
};

const base: Palette = { bg: colors.bg, panel: colors.panel, panel2: colors.panel2, line: colors.line, lineHi: colors.lineHi, dim: colors.dim, mode: colors.lineHi, modeBg: colors.panel2, accent: colors.accent, accentText: colors.accentText, glow: null };

export const palettes: Record<"base" | "ban" | "pick", Palette> = {
  base,
  ban: { bg: "#1c0809", panel: "#2a0f11", panel2: "#381517", line: "#5a2327", lineHi: "#8a3a3f", dim: colors.dim, mode: "#ff4d50", modeBg: "#4a1519", accent: colors.accent, accentText: "#ffffff", glow: "#4a1013" },
  pick: { bg: "#010a13", panel: "#0a1428", panel2: "#091e33", line: "#1e3a4a", lineHi: "#0f7c8a", dim: "#8fa6ad", mode: "#0ac8b9", modeBg: "#06303a", accent: "#0ac8b9", accentText: "#010a13", glow: "#0b3a4d" },
};

type ModeState = { mode: DraftMode; set: (mode: DraftMode) => void };
export const useDraftMode = create<ModeState>((set) => ({ mode: null, set: (mode) => set({ mode }) }));

export const usePalette = (): Palette => palettes[useDraftMode((s) => s.mode) ?? "base"];

// Riot's own "no champion" icon, used for a skipped ban.
export const NO_BAN_ICON_URL = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png";
