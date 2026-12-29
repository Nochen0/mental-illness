// Black and red, flat. One theme for now; screens read colours from here so a second theme can slot in later.
export const colors = {
  bg: "#09090a",
  panel: "#131315",
  panel2: "#1b1b1e",
  line: "#2a2a2e",
  lineHi: "#55555c",
  text: "#f4f4f5",
  dim: "#8d8d96",
  accent: "#e5383b",
  accentText: "#ffffff",
  bad: "#b3262a",
  warn: "#f0a33c",
  warnLine: "#6b4a1c",
  good: "#4ade80",
  errorBg: "#2a1214",
  errorLine: "#6e1f23",
  errorText: "#ff9a9d",
} as const;

// whose turn a marker is for; fixed, so it does not change with the draft mode. Blue is only ever me
export const turnColors = { me: "#0ac8b9", ally: "#f4f4f5", enemy: "#ff4d50" } as const;

// a friend's status dot: the edge is the brighter shade of the fill
export const statusColors = {
  online: { fill: "#1f9d4d", edge: "#4ade80" },
  playing: { fill: "#07879a", edge: "#0acbe6" },
  away: { fill: "#a8691b", edge: "#f0a33c" },
  offline: { fill: "#3a3a40", edge: "#6d6d76" },
} as const;

export const radius = { r: 8, rs: 6, tile: 12 } as const;

export const fonts = {
  medium: "Montserrat_500Medium",
  semibold: "Montserrat_600SemiBold",
  bold: "Montserrat_700Bold",
  black: "Montserrat_800ExtraBold",
  mono: "JetBrainsMono_600SemiBold",
  monoBold: "JetBrainsMono_700Bold",
  rank: "IBMPlexSans_600SemiBold",
} as const;
