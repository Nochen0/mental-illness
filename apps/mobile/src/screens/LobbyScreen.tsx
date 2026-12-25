import { ScrollView, StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { CreateLobbyButton } from "../components/CreateLobbyButton";
import { LobbyMemberRow } from "../components/LobbyMemberRow";
import { PcLink } from "../components/PcLink";
import { RoleSlots } from "../components/RoleSlots";
import { lobbyTitle, memberName, roleIssues, startBlocker } from "../champSelect/derive";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors } from "../theme/tokens";

export function LobbyScreen() {
  const lobby = useSessionSelector((s) => s.state.lobby);
  const { run, pending, error } = useQueueCommand("startQueue");
  if (!lobby) return null;
  const blocker = startBlocker(lobby);
  const roles = roleIssues(lobby);
  const rolesBlock = roles.messages.length > 0;
  // the role messages say more than the client's generic "can't start"
  const hint = rolesBlock && lobby.isLeader ? null : blocker;
  const startLabel = lobby.isCustom ? "Start game" : "Find match";
  return (
    <View style={styles.root}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.middle}>
        <AppText variant="label">In the lobby</AppText>
        <AppText variant="title">{lobbyTitle(lobby)}</AppText>
        <View style={styles.chips}>
          <Chip label={`${lobby.members.length}/${lobby.maxMembers} players`} />
          {lobby.draft ? null : <Chip label="Champ select on PC" />}
          {lobby.isCustom ? <Chip label="Custom" /> : null}
        </View>
        <View style={styles.members}>
          {lobby.positions ? (
            <View style={styles.columns}>
              <AppText variant="mono" style={styles.column}>{lobby.isCustom ? "ROLE" : "1ST"}</AppText>
              {lobby.isCustom ? null : <AppText variant="mono" style={styles.column}>2ND</AppText>}
            </View>
          ) : null}
          {lobby.members.map((m, i) => (
            <LobbyMemberRow key={i} member={m} name={memberName(m, i)} clashing={roles.clashing.has(i)} single={lobby.isCustom} />
          ))}
        </View>
        {lobby.positions ? <RoleSlots positions={lobby.positions} single={lobby.isCustom} /> : null}
      </ScrollView>
      <View style={styles.footer}>
        {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
        {roles.messages.map((message) => (
          <AppText key={message} variant="dim" style={styles.error}>{message}</AppText>
        ))}
        {hint ? <AppText variant="dim" style={styles.hint}>{hint}</AppText> : null}
        {lobby.isLeader && !lobby.isCustom ? <CreateLobbyButton label="Change mode" variant="ghost" current={lobby.queueId} /> : null}
        <Button label={pending ? "Starting…" : startLabel} disabled={blocker !== null || rolesBlock || pending} onPress={() => void run()} style={styles.start} />
        <PcLink />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  middle: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  members: { alignSelf: "stretch", gap: 6, marginTop: 8 },
  // lines the headings up with the role boxes in the rows below
  columns: { flexDirection: "row", justifyContent: "flex-end", gap: 6, paddingRight: 11 },
  column: { width: 36, textAlign: "center", fontSize: 9 },
  footer: { alignItems: "center", gap: 10, paddingBottom: 22, paddingHorizontal: 20 },
  start: { alignSelf: "stretch" },
  hint: { textAlign: "center", fontSize: 13 },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
