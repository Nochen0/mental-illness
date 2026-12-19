import { Image } from "expo-image";

// The client's own position icons, fetched at runtime (we don't ship Riot assets). Tinted to a single colour.
const BASE = "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-champ-select/global/default/svg";
const KNOWN = new Set(["top", "jungle", "middle", "bottom", "utility"]);
// the client ships fill only as a PNG, in the lobby plugin rather than champ select's
const FILL_URL = "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-parties/global/default/icon-position-fill.png";

type Props = { position: string; size: number; color?: string };

export function RoleIcon({ position, size, color = "#ffffff" }: Props) {
  if (position !== "fill" && !KNOWN.has(position)) return null;
  const uri = position === "fill" ? FILL_URL : `${BASE}/position-${position}.svg`;
  return <Image source={{ uri }} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
}
