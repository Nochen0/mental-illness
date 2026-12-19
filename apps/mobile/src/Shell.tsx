import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Router } from "./app/Router";
import { Backdrop } from "./components/Backdrop";
import { ConnectionBar } from "./components/ConnectionBar";
import { useSessionSelector } from "./hooks/useSessionSelector";
import { LinearGradient } from "expo-linear-gradient";
import { usePalette } from "./theme/mode";

export function Shell() {
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const paired = useSessionSelector((s) => !["starting", "unpaired", "pairing", "rejected"].includes(s.status.kind));
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: palette.bg }]}>
      {palette.glow ? <LinearGradient colors={[palette.glow, palette.bg]} locations={[0, 0.7]} style={styles.glow} pointerEvents="none" /> : null}
      <Backdrop />
      {paired ? <ConnectionBar /> : null}
      <View style={styles.body}>
        <Router />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  glow: { position: "absolute", left: 0, right: 0, top: 0, height: 480 },
  body: { flex: 1 },
});
