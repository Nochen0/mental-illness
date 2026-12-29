import { Image } from "expo-image";
import { StyleSheet } from "react-native";
import { CROWN_ICON } from "../champSelect/clientIcons";
import { useSavedIcon } from "../hooks/useSavedIcon";

// Sits on the member list's top border, over the leader's row.
export function LeaderCrown() {
  const uri = useSavedIcon(CROWN_ICON);
  return <Image source={{ uri }} accessible accessibilityLabel="Party leader" style={styles.crown} contentFit="contain" />;
}

const styles = StyleSheet.create({
  // centred on the 7px ready dot, which starts 14px in
  crown: { position: "absolute", top: -8, left: 10, width: 16, height: 16 },
});
