import { StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { PcLink } from "../components/PcLink";
import { RoleIcon } from "../components/RoleIcon";
import { lobbyTitle, startBlocker } from "../champSelect/derive";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors } from "../theme/tokens";

export function LobbyScreen() {
  const lobby = useSessionSelector((s) => s.state.lobby);
  const { run, pending, error } = useQueueCommand("startQueue");
  if (!lobby) return null;
  const blocker = startBlocker(lobby);
  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <AppText variant="label">In the lobby</AppText>
        <AppText variant="title">{lobbyTitle(lobby)}</AppText>
        <View style={styles.chips}>
          <Chip label={`${lobby.members.length}/${lobby.maxMembers} players`} />
          {lobby.draft ? null : <Chip label="Champ select on PC" />}
          {lobby.isCustom ? <Chip label="Custom" /> : null}
        </View>
        <View style={styles.members}>
          {lobby.members.map((m, i) => (
            <View key={i} style={styles.member}>
              <View style={[styles.dot, { backgroundColor: m.ready ? colors.good : colors.warn }]} />
              <AppText variant={m.isLocal ? "body" : "dim"}>{m.name ?? (m.isLocal ? "You" : `Player ${i + 1}`)}</AppText>
              {m.isLeader ? <AppText variant="mono">leader</AppText> : null}
            </View>
          ))}
        </View>
        {lobby.positions ? (
          <View style={styles.positions}>
            <AppText variant="dim">Roles</AppText>
            {lobby.positions.map((p, i) =>
              p ? <RoleIcon key={i} position={p} size={22} color={i === 0 ? colors.text : colors.dim} /> : <AppText key={i} variant="dim">–</AppText>,
            )}
          </View>
        ) : null}
      </View>
      <View style={styles.footer}>
        {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
        {blocker ? <AppText variant="dim" style={styles.hint}>{blocker}</AppText> : null}
        <Button label={pending ? "Starting…" : "Find match"} disabled={blocker !== null || pending} onPress={() => void run()} style={styles.start} />
        <PcLink />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  members: { gap: 6, alignItems: "flex-start", marginTop: 8 },
  member: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  positions: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  footer: { alignItems: "center", gap: 10, paddingBottom: 22, paddingHorizontal: 20 },
  start: { alignSelf: "stretch" },
  hint: { textAlign: "center", fontSize: 13 },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
