import { AUTO_ACCEPT_MAX_DELAY, AUTO_ACCEPT_SAFETY_SECONDS, defaultPcPrefs, type AutoAcceptMode, type AutoAcceptPrefs } from "@mental-illness/protocol";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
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
  unsupported: "Update the agent on your PC to use these settings.",
};

const FALLBACK = defaultPcPrefs().autoAccept;

const describe = (a: AutoAcceptPrefs): string => {
  if (a.mode === "instant") return "Accepts as soon as a match is found, even when you're away from the PC. Missing champ select can still get you a dodge penalty.";
  if (a.mode === "delayed") return `Accepts when the League client's ready-check timer reaches ${a.delaySeconds}s. Never set later than ${AUTO_ACCEPT_MAX_DELAY}s.`;
  return "You answer ready checks yourself.";
};

export function AutoAcceptSection() {
  const pc = useSessionSelector((s) => s.pcs.find((p) => p.id === s.activeId));
  const { values, status, error, update } = usePcPrefs();
  const [confirming, setConfirming] = useState(false);
  const auto = values?.autoAccept ?? FALLBACK;
  const setAuto = (patch: Partial<AutoAcceptPrefs>) => update((v) => ({ ...v, autoAccept: { ...v.autoAccept, ...patch } }));

  const choose = (mode: AutoAcceptMode) => {
    if (mode === "delayed" && !auto.delayedAcknowledged) return setConfirming(true);
    setConfirming(false);
    setAuto({ mode });
  };

  return (
    <SettingsSection title="On this PC" subtitle={pcLabel(pc)} disabledReason={DISABLED[status] ?? null}>
      <SettingRow label="Auto-accept" description={status === "saving" ? "Saving…" : describe(auto)}>
        <Segmented options={MODES} value={confirming ? "delayed" : auto.mode} onChange={choose} />
        {confirming ? (
          <WarningBox
            title="Experimental, not recommended"
            footer={
              <View style={styles.actions}>
                <Button label="Cancel" variant="ghost" style={styles.action} onPress={() => setConfirming(false)} />
                <Button
                  label="I understand"
                  color={colors.warn}
                  style={styles.action}
                  onPress={() => {
                    setConfirming(false);
                    setAuto({ mode: "delayed", delayedAcknowledged: true });
                  }}
                />
              </View>
            }
          >
            <AppText variant="dim" style={styles.warning}>
              Riot's servers enforce the ready-check deadline. Your PC only sees the League client's copy of that timer. That copy counts in whole seconds, runs behind the server by your network delay, and can stall while the PC is busy or waking up. After that, the accept still has to travel to Riot.
            </AppText>
            <AppText variant="dim" style={styles.warning}>
              A late accept counts as a missed ready check. You're removed from the queue, and repeated misses can get you a queue lockout. The delay is capped so at least {AUTO_ACCEPT_SAFETY_SECONDS}s remain, but that can't guarantee your accept arrives in time. Use Instant if you only want hands-free accepting.
            </AppText>
          </WarningBox>
        ) : null}
        {!confirming && auto.mode === "delayed" ? (
          <View style={styles.delay}>
            <AppText variant="dim" style={styles.delayLabel}>Accept after</AppText>
            <Stepper label="delay" unit="s" value={auto.delaySeconds} min={1} max={AUTO_ACCEPT_MAX_DELAY} onChange={(delaySeconds) => setAuto({ delaySeconds })} />
          </View>
        ) : null}
        {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      </SettingRow>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, paddingVertical: 11 },
  warning: { fontSize: 12, lineHeight: 17 },
  delay: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  delayLabel: { fontSize: 13 },
  error: { fontSize: 12, color: colors.errorText },
});
