import { Image } from "expo-image";
import { profileIconUrl } from "../champSelect/clientIcons";
import { colors } from "../theme/tokens";

type Props = { iconId: number | null; size: number; radius: number; opacity?: number };

export function PlayerIcon({ iconId, size, radius, opacity = 1 }: Props) {
  return <Image source={iconId === null ? null : { uri: profileIconUrl(iconId) }} style={{ width: size, height: size, borderRadius: radius, opacity, backgroundColor: colors.panel2 }} contentFit="cover" />;
}
