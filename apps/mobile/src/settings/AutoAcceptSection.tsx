import { AUTO_ACCEPT_MAX_DELAY, AUTO_ACCEPT_SAFETY_SECONDS, defaultPcPrefs, type AutoAcceptMode, type AutoAcceptPrefs } from "@mental-illness/protocol";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { InfoIcon } from "../components/InfoIcon";
import { pcLabel } from "../components/PcSheet";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors } from "../theme/tokens";
import { Segmented, type SegmentOption } from "./rows/Segmented";
import { SettingRow } from "./rows/SettingRow";
import { SettingsSection } from "./rows/SettingsSection";
import { Stepper } from "./rows/Stepper";
import { WarningBox } from "./rows/WarningBox";
import { usePcPrefs } from "./usePcPrefs";

const MODES: readonly SegmentOption<AutoAcceptMode>[] = [
  { value: "off", label: "Off" },
  { value: "instant", label: "Instant" },
  { value: "delayed", label: "Delayed", badge: "Experimental" },
];

const DISABLED: Record<string, string> = {
  offline: "Connect to your PC to change these.",
  unsupported: "Update the desktop app on your PC to use these settings.",
};

const FALLBACK = defaultPcPrefs().autoAccept;

const describe = (a: AutoAcceptPrefs): string => {
  if (a.mode === "instant") return "Accepts as soon as a match is found, even when you're away from the PC. Missing champ select can still get you a dodge penalty.";
  if (a.mode === "delayed") return `Accepts when the League client's ready-check timer reaches ${a.delaySeconds}s. Never set later than ${AUTO_ACCEPT_MAX_DELAY}s.`;
  return "You answer ready checks yourself.";
};

// `onWarningShown` runs once the warning is laid out, so the sheet can bring its buttons into view.
export function AutoAcceptSection({ onWarningShown }: { onWarningShown: () => void }) {
  const pc = useSessionSelector((s) => s.pcs.find((p) => p.id === s.activeId));
  const { values, status, error, update } = usePcPrefs();
  // "confirm" asks before delayed is first turned on, "read" shows the same warning again later
  const [warning, setWarning] = useState<"confirm" | "read" | null>(null);
  const auto = values?.autoAccept ?? FALLBACK;
  const setAuto = (patch: Partial<AutoAcceptPrefs>) => update((v) => ({ ...v, autoAccept: { ...v.autoAccept, ...patch } }));

  const choose = (mode: AutoAcceptMode) => {
    if (mode === "delayed" && !auto.delayedAcknowledged) return setWarning("confirm");
    setWarning(null);
    setAuto({ mode });
  };

  return (
    <SettingsSection title="On this PC" subtitle={pcLabel(pc)} disabledReason={DISABLED[status] ?? null}>
      <SettingRow label="Auto-accept" description={describe(auto)}>
        <Segmented options={MODES} value={warning === "confirm" ? "delayed" : auto.mode} onChange={choose} />
        {warning !== "confirm" && auto.mode === "delayed" ? (
          <View style={styles.delay}>
            <View style={styles.delayText}>
              <AppText variant="dim" style={styles.delayLabel}>Accept after</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel="About delayed accept" accessibilityState={{ expanded: warning === "read" }} hitSlop={12} onPress={() => setWarning(warning ? null : "read")}>
                <InfoIcon size={18} color={colors.warn} />
              </Pressable>
            </View>
            <Stepper label="delay" unit="s" value={auto.delaySeconds} min={1} max={AUTO_ACCEPT_MAX_DELAY} onChange={(delaySeconds) => setAuto({ delaySeconds })} />
          </View>
        ) : null}
        {warning ? (
          <View onLayout={onWarningShown}>
            <WarningBox
              title="Experimental, not recommended"
              footer={
                warning === "read" ? (
                  <Button label="Close" variant="ghost" style={styles.close} onPress={() => setWarning(null)} />
                ) : (
                  <View style={styles.actions}>
                    <Button label="Cancel" variant="ghost" style={styles.action} onPress={() => setWarning(null)} />
                    <Button
                      label="I understand"
                      color={colors.warn}
                      style={styles.action}
                      onPress={() => {
                        setWarning(null);
                        setAuto({ mode: "delayed", delayedAcknowledged: true });
                      }}
                    />
                  </View>
                )
              }
            >
              <AppText variant="dim" style={styles.warning}>
                Riot's servers enforce the ready-check deadline. Your PC only sees the League client's copy of that timer. That copy counts in whole seconds, runs behind the server by your network delay, and can stall while the PC is busy or waking up. After that, the accept still has to travel to Riot.
              </AppText>
              <AppText variant="dim" style={styles.warning}>
                A late accept counts as a missed ready check. You're removed from the queue, and repeated misses can get you a queue lockout. The delay is capped so at least {AUTO_ACCEPT_SAFETY_SECONDS}s remain, but that can't guarantee your accept arrives in time. Use Instant if you only want hands-free accepting.
              </AppText>
            </WarningBox>
          </View>
        ) : null}
        {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      </SettingRow>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8 },
  close: { paddingVertical: 11 },
  action: { flex: 1, paddingVertical: 11 },
  warning: { fontSize: 12, lineHeight: 17 },
  delay: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  delayText: { flexDirection: "row", alignItems: "center", gap: 8 },
  delayLabel: { fontSize: 13 },
  error: { fontSize: 12, color: colors.errorText },
});
