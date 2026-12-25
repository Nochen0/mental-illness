import { StyleSheet, View } from "react-native";
import { radius } from "../theme/tokens";
import { usePalette } from "../theme/mode";

// The selection ring of a grid tile. Only the selected tile mounts it, so a mode change recolours one ring and no other tile.
export function TileRing() {
  const accent = usePalette().accent;
  return <View pointerEvents="none" style={[styles.ring, { borderColor: accent, boxShadow: `0 0 9px 1px ${accent}99` }]} />;
}

const styles = StyleSheet.create({ ring: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderWidth: 2, borderRadius: radius.tile } });
