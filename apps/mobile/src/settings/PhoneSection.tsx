import { Linking, Pressable, StyleSheet } from "react-native";
import { AppText } from "../components/AppText";
import { useNotificationPermission } from "../hooks/useNotificationPermission";
import { colors } from "../theme/tokens";
import { useLocalPrefs } from "./localPrefs";
import { SettingsSection } from "./rows/SettingsSection";
import { ToggleRow } from "./rows/ToggleRow";

export function PhoneSection() {
  const keepScreenOn = useLocalPrefs((s) => s.keepScreenOn);
  const matchFoundAlerts = useLocalPrefs((s) => s.matchFoundAlerts);
  const set = useLocalPrefs((s) => s.set);
  const { permission, request } = useNotificationPermission();
  const blocked = matchFoundAlerts && permission === "blocked";

  return (
    <SettingsSection title="This phone">
      <ToggleRow label="Keep screen on" description="Stops the phone dimming while the app is open." value={keepScreenOn} onChange={(v) => set({ keepScreenOn: v })} />
      <ToggleRow
        label="Match-found notifications"
        description="Alerts you when a match is found while the app is in the background."
        value={matchFoundAlerts}
        onChange={(v) => {
          set({ matchFoundAlerts: v });
          if (v && permission === "askable") void request();
        }}
      >
        {blocked ? (
          <Pressable accessibilityRole="link" onPress={() => void Linking.openSettings()}>
            <AppText variant="dim" style={styles.blocked}>Blocked in Android settings. Tap to open them.</AppText>
          </Pressable>
        ) : null}
      </ToggleRow>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  blocked: { fontSize: 12, color: colors.warn, textDecorationLine: "underline" },
});
