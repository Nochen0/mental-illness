import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet } from "react-native";
import { usePalette } from "../theme/mode";

const LOCATIONS = [0, 0.7] as const;

// The screen background: the mode's colour with a lit top. Owns the palette subscription so the shell and screens above it don't rerender.
export function ModeGlow() {
  const { bg, glow } = usePalette();
  return <LinearGradient colors={[glow ?? bg, bg]} locations={LOCATIONS} style={styles.fill} pointerEvents="none" />;
}

const styles = StyleSheet.create({ fill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } });
