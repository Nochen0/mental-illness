import { Image } from "expo-image";
import { roleIconUrl } from "../champSelect/clientIcons";
import { useSavedIcon } from "../hooks/useSavedIcon";

type Props = { position: string; size: number; color?: string };

export function RoleIcon({ position, size, color = "#ffffff" }: Props) {
  const url = roleIconUrl(position);
  const uri = useSavedIcon(url ?? "");
  if (!url) return null;
  return <Image source={{ uri }} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
}
