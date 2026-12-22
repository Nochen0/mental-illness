import { Image } from "expo-image";

type Props = { uri: string; size: number; color: string };

export function ClientIcon({ uri, size, color }: Props) {
  return <Image source={{ uri }} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
}
