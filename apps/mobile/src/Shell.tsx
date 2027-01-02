import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Router } from "./app/Router";
import { Backdrop } from "./components/Backdrop";
import { ConnectionBar } from "./components/ConnectionBar";
import { useSessionSelector } from "./hooks/useSessionSelector";
import { ModeGlow } from "./components/ModeGlow";
import { TurnFlash } from "./components/TurnFlash";
import { UpdateNotice } from "./components/UpdateNotice";
import { UpdateSheet } from "./components/UpdateSheet";
import { colors } from "./theme/tokens";

export function Shell() {
  const insets = useSafeAreaInsets();
  const paired = useSessionSelector((s) => !["starting", "unpaired", "pairing", "rejected"].includes(s.status.kind));
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ModeGlow />
      <Backdrop />
      <UpdateNotice />
      {paired ? <ConnectionBar /> : null}
      <View style={styles.body}>
        <Router />
      </View>
      <UpdateSheet />
      <TurnFlash />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
});
