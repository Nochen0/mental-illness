import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { startMatchFoundAlerts } from "./alerts/matchFound";
import { directory, session } from "./app/services";
import { ScreenAwake } from "./settings/ScreenAwake";
import { Shell } from "./Shell";
import { colors } from "./theme/tokens";
import { useAppFonts } from "./theme/useAppFonts";
import { startUpdateChecks } from "./update/updateStore";

export function App() {
  const fontsReady = useAppFonts();

  useEffect(() => {
    void session.start();
    void directory.start();
    const stopAlerts = startMatchFoundAlerts(session);
    const stopUpdates = startUpdateChecks();
    // Back in the foreground: don't wait for the retry timer.
    const sub = AppState.addEventListener("change", (state) => state === "active" && session.nudge());
    return () => {
      sub.remove();
      stopUpdates();
      void stopAlerts.then((stop) => stop());
      session.stop();
    };
  }, []);

  if (!fontsReady) return <View style={styles.root} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ScreenAwake />
      <Shell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg } });
