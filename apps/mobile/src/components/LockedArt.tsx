import { StyleSheet, View } from "react-native";

// Laid over art I don't own: a black layer in saturation mode removes the colour, the second one dims it.
export function LockedArt() {
  return (
    <>
      <View style={styles.grey} pointerEvents="none" />
      <View style={styles.dim} pointerEvents="none" />
    </>
  );
}

const styles = StyleSheet.create({
  grey: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#000", mixBlendMode: "saturation" },
  dim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)" },
});
