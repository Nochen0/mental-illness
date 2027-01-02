import { Linking, Pressable, StyleSheet } from "react-native";
import { AppText } from "../components/AppText";
import { useNotificationPermission } from "../hooks/useNotificationPermission";
import { colors } from "../theme/tokens";
import { useLocalPrefs } from "./localPrefs";
import { SettingsSection } from "./rows/SettingsSection";
import { ToggleRow } from "./rows/ToggleRow";

export function PhoneSection() {
  const keepScreenOn = useLocalPrefs((s) => s.keepScreenOn);
  const turnVibration = useLocalPrefs((s) => s.turnVibration);
  const matchFoundAlerts = useLocalPrefs((s) => s.matchFoundAlerts);
  const gameLoadedAlerts = useLocalPrefs((s) => s.gameLoadedAlerts);
  const set = useLocalPrefs((s) => s.set);
  const { permission, request } = useNotificationPermission();
  const blockedHint =
    permission === "blocked" ? (
      <Pressable accessibilityRole="link" onPress={() => void Linking.openSettings()}>
        <AppText variant="dim" style={styles.blocked}>Blocked in Android settings. Tap to open them.</AppText>
      </Pressable>
    ) : null;

  return (
    <SettingsSection title="This phone">
      <ToggleRow label="Keep screen on" description="Stops the phone dimming while the app is open." value={keepScreenOn} onChange={(v) => set({ keepScreenOn: v })} />
      <ToggleRow label="Vibrate on your turn" description="Buzzes when your ban or pick starts, while the app is open." value={turnVibration} onChange={(v) => set({ turnVibration: v })} />
      <ToggleRow
        label="Match-found notifications"
        description="Alerts you when a match is found while the app is in the background."
        value={matchFoundAlerts}
        onChange={(v) => {
          set({ matchFoundAlerts: v });
          if (v && permission === "askable") void request();
        }}
      >
        {matchFoundAlerts ? blockedHint : null}
      </ToggleRow>
      <ToggleRow
        label="Match-start notifications"
        description="Alerts you when the loading screen ends while the app is in the background."
        value={gameLoadedAlerts}
        onChange={(v) => {
          set({ gameLoadedAlerts: v });
          if (v && permission === "askable") void request();
        }}
      >
        {gameLoadedAlerts ? blockedHint : null}
      </ToggleRow>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  blocked: { fontSize: 12, color: colors.warn, textDecorationLine: "underline" },
});
