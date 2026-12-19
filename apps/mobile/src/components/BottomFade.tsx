import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";
import { usePalette } from "../theme/mode";

// Fades the bottom of the grid into the screen background, which changes with the draft mode.
export function BottomFade() {
  const bg = usePalette().bg;
  return <LinearGradient colors={[`${bg}00`, bg]} style={styles.fade} pointerEvents="none" />;
}

const styles = StyleSheet.create({ fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 22 } });
