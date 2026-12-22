import { Image } from "expo-image";
import { useSavedIcon } from "../hooks/useSavedIcon";

type Props = { uri: string; size: number; color: string };

export function ClientIcon({ uri, size, color }: Props) {
  const saved = useSavedIcon(uri);
  return <Image source={{ uri: saved }} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
}
