import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { directory, session } from "./app/services";
import { Shell } from "./Shell";
import { colors } from "./theme/tokens";
import { useAppFonts } from "./theme/useAppFonts";

export function App() {
  const fontsReady = useAppFonts();

  useEffect(() => {
    void session.start();
    void directory.start();
    // Back in the foreground: don't wait for the retry timer.
    const sub = AppState.addEventListener("change", (state) => state === "active" && session.nudge());
    return () => {
      sub.remove();
      session.stop();
    };
  }, []);

  if (!fontsReady) return <View style={styles.root} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Shell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg } });
