import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useChampionData } from "../hooks/useChampionData";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { SettingsSheet } from "../settings/SettingsSheet";
import { colors, fonts, radius } from "../theme/tokens";
import { DisclaimerButton } from "./DisclaimerButton";
import { GearIcon } from "./GearIcon";
import { pcLabel, PcSheet } from "./PcSheet";

export function ConnectionBar() {
  const kind = useSessionSelector((s) => s.status.kind);
  const lcu = useSessionSelector((s) => s.state.lcu);
  const pc = useSessionSelector((s) => s.pcs.find((p) => p.id === s.activeId));
  const inDraft = useSessionSelector((s) => s.state.phase === "ChampSelect");
  const { refreshing } = useChampionData();
  const [sheet, setSheet] = useState<"pcs" | "settings" | null>(null);

  let text = `Connected to ${pcLabel(pc)}`;
  let tone: "ok" | "warn" | "dim" = "ok";
  if (kind === "offline") [text, tone] = ["PC offline, retrying…", "warn"];
  else if (kind === "connecting") [text, tone] = ["Connecting…", "dim"];
  else if (lcu === "disconnected") [text, tone] = ["League client not running", "dim"];

  // The draft needs the room, so the bar only shows there when something is wrong.
  if (inDraft && tone === "ok") return null;

  const dot = tone === "ok" ? colors.good : tone === "warn" ? colors.warn : colors.dim;
  return (
    <View style={styles.row}>
    <Pressable accessibilityRole="button" accessibilityLabel="Your PCs" onPress={() => setSheet("pcs")} style={[styles.bar, tone === "warn" && styles.warnBar]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.text, tone === "warn" && { color: colors.warn }]} numberOfLines={1}>
        {text}
      </Text>
      {refreshing ? <Text style={styles.updating}>updating champions…</Text> : null}
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={6} onPress={() => setSheet("settings")} style={styles.gear}>
      <GearIcon color={colors.dim} />
    </Pressable>
    <DisclaimerButton />
    <PcSheet visible={sheet === "pcs"} onClose={() => setSheet(null)} />
    <SettingsSheet visible={sheet === "settings"} onClose={() => setSheet(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "stretch", gap: 8, marginHorizontal: 14, marginTop: 4 },
  gear: { width: 34, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.rs },
  bar: { flex: 1, paddingVertical: 7, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.rs, overflow: "hidden" },
  warnBar: { borderColor: colors.warn },
  dot: { width: 7, height: 7, borderRadius: 4 },
  text: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.dim, flexShrink: 1 },
  updating: { marginLeft: "auto", fontFamily: fonts.mono, fontSize: 10.5, color: colors.accent },
});
