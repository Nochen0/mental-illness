import { Image } from "expo-image";

// The client's own position icons, fetched at runtime (we don't ship Riot assets). Tinted to a single colour.
const BASE = "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-champ-select/global/default/svg";
const KNOWN = new Set(["top", "jungle", "middle", "bottom", "utility"]);

type Props = { position: string; size: number; color?: string };

export function RoleIcon({ position, size, color = "#ffffff" }: Props) {
  if (!KNOWN.has(position)) return null;
  return <Image source={{ uri: `${BASE}/position-${position}.svg` }} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
}
