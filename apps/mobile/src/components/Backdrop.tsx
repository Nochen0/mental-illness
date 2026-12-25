import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { useBackdrop } from "../champSelect/backdropStore";
import { usePalette } from "../theme/mode";

const HEIGHT = 230;

export function Backdrop() {
  const url = useBackdrop((s) => s.url);
  const palette = usePalette();
  const greyed = useBackdrop((s) => s.greyed);
  if (!url) return null;
  return (
    <View style={styles.band} pointerEvents="none">
      <Image key={url} source={{ uri: url }} style={styles.image} contentFit="cover" contentPosition="top" transition={350} />
      {/* A black layer in saturation mode removes the colour, so a ban reads as greyed out. */}
      {greyed ? <View style={styles.grey} /> : null}
      <LinearGradient colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0.38)", "rgba(0,0,0,0.5)", palette.bg]} locations={[0, 0.3, 0.62, 1]} style={styles.fade} />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: "absolute", left: 0, right: 0, top: 0, height: HEIGHT, overflow: "hidden" },
  image: { width: "100%", height: "100%" },
  grey: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#000", mixBlendMode: "saturation", opacity: 1 },
  fade: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
});
