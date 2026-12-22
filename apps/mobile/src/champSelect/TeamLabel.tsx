import { StyleSheet, Text } from "react-native";
import { usePalette } from "../theme/mode";
import { fonts } from "../theme/tokens";

export function TeamLabel({ ally, first }: { ally: boolean; first: boolean }) {
  const palette = usePalette();
  return (
    <Text style={[styles.text, { color: palette.dim }]}>
      {ally ? "YOUR TEAM" : "ENEMY TEAM"}
      {first ? <Text style={styles.first}>{"  ·  FIRST PICK"}</Text> : null}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.monoBold, fontSize: 9.5, letterSpacing: 1.2 },
  first: { fontFamily: fonts.mono, opacity: 0.6 },
});
