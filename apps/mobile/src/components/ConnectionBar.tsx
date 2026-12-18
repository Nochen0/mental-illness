import { StyleSheet, Text, View } from "react-native";
import { useChampionData } from "../hooks/useChampionData";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts, radius } from "../theme/tokens";

const host = (url: string | null) => (url ?? "").replace(/^wss?:\/\//, "").replace(/\/+$/, "");

export function ConnectionBar() {
  const kind = useSessionSelector((s) => s.status.kind);
  const lcu = useSessionSelector((s) => s.state.lcu);
  const url = useSessionSelector((s) => s.url);
  const inDraft = useSessionSelector((s) => s.state.phase === "ChampSelect");
  const { refreshing } = useChampionData();

  let text = `Connected to ${host(url)}`;
  let tone: "ok" | "warn" | "dim" = "ok";
  if (kind === "offline") [text, tone] = ["PC offline, retrying…", "warn"];
  else if (kind === "connecting") [text, tone] = ["Connecting…", "dim"];
  else if (lcu === "disconnected") [text, tone] = ["League client not running", "dim"];

  // The draft needs the room, so the bar only shows there when something is wrong.
  if (inDraft && tone === "ok") return null;

  const dot = tone === "ok" ? colors.good : tone === "warn" ? colors.warn : colors.dim;
  return (
    <View style={[styles.bar, tone === "warn" && styles.warnBar]}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={[styles.text, tone === "warn" && { color: colors.warn }]} numberOfLines={1}>
        {text}
      </Text>
      {refreshing ? <Text style={styles.updating}>updating champions…</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: 14, marginTop: 4, paddingVertical: 7, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.rs, overflow: "hidden" },
  warnBar: { borderColor: colors.warn },
  dot: { width: 7, height: 7, borderRadius: 4 },
  text: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.dim, flexShrink: 1 },
  updating: { marginLeft: "auto", fontFamily: fonts.mono, fontSize: 10.5, color: colors.accent },
});
