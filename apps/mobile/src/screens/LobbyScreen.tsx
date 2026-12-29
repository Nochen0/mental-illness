import { useState } from "react";
import { Animated, ScrollView, StyleSheet, View } from "react-native";
import { FadeIn } from "../components/FadeIn";
import { InviteRow } from "../components/InviteRow";
import { InviteStrip } from "../components/InviteStrip";
import { LeaderCrown } from "../components/LeaderCrown";
import { LeaveLobbyButton } from "../components/LeaveLobbyButton";
import { LobbyActions } from "../components/LobbyActions";
import { LobbyInfoRow } from "../components/LobbyInfoRow";
import { LobbyMemberRow } from "../components/LobbyMemberRow";
import { LobbyStatus } from "../components/LobbyStatus";
import { QueueActions } from "../components/QueueActions";
import { QueueStatus } from "../components/QueueStatus";
import { RoleSlots } from "../components/RoleSlots";
import { leaderFirst, lobbyTitle, memberName, memberRank, roleIssues } from "../champSelect/derive";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { useSlideOnChange } from "../hooks/useSlideOnChange";
import { canInviteNow, memberActions } from "../lobby/party";
import { colors, radius } from "../theme/tokens";

export function LobbyScreen() {
  const current = useSessionSelector((s) => s.state.lobby);
  const queueing = useSessionSelector((s) => s.state.phase === "Matchmaking");
  const leave = useQueueCommand("leaveLobby");
  const slide = useSlideOnChange(queueing);
  // no fade when the screen itself opens, e.g. back from a match-found screen
  const [openedQueueing] = useState(queueing);
  const [switched, setSwitched] = useState(false);
  if (!switched && queueing !== openedQueueing) setSwitched(true);
  if (!current) return null;
  // reordered before anything reads it: role issues and "Player 2" labels go by position in the list
  const lobby = leaderFirst(current);
  const issues = roleIssues(lobby);
  const view = queueing ? "queue" : "lobby";
  return (
    <View style={styles.root}>
      {queueing ? null : <InviteStrip />}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.middle}>
        <FadeIn key={`status-${view}`} animate={switched} style={styles.status}>
          {queueing ? <QueueStatus title={lobbyTitle(lobby)} /> : <LobbyStatus lobby={lobby} leaving={leave.pending} />}
        </FadeIn>
        {queueing ? null : (
          <FadeIn animate={switched} style={styles.leave}>
            <LeaveLobbyButton confirm={lobby.members.length > 1} pending={leave.pending} onLeave={() => void leave.run()} />
          </FadeIn>
        )}
        {queueing ? null : (
          <FadeIn animate={switched} style={styles.info}>
            <LobbyInfoRow lobby={lobby} />
          </FadeIn>
        )}
        <Animated.View ref={slide.ref} onLayout={slide.onLayout} style={[styles.party, slide.style]}>
          <View style={styles.members}>
            {lobby.members.map((m, i) => (
              <LobbyMemberRow key={m.puuid || i} member={m} name={memberName(m, i)} rank={memberRank(m, lobby.queueId)} clashing={!queueing && issues.clashing.has(i)} single={lobby.isCustom} actions={queueing ? null : memberActions(lobby, m)} />
            ))}
          </View>
          {lobby.members[0]?.isLeader ? <LeaderCrown /> : null}
        </Animated.View>
        {!queueing && (canInviteNow(lobby) || lobby.invited.length > 0) ? (
          <FadeIn animate={switched} style={styles.invites}>
            <InviteRow lobby={lobby} />
          </FadeIn>
        ) : null}
        {lobby.positions && !queueing ? (
          <FadeIn animate={switched}>
            <RoleSlots positions={lobby.positions} single={lobby.isCustom} />
          </FadeIn>
        ) : null}
      </ScrollView>
      <FadeIn key={`actions-${view}`} animate={switched} style={styles.footer}>
        {queueing ? (
          <QueueActions />
        ) : (
          <LobbyActions lobby={lobby} issues={issues} leaving={leave.pending} leaveError={leave.error} />
        )}
      </FadeIn>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  middle: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  status: { alignItems: "center", gap: 8, marginBottom: 8 },
  info: { alignSelf: "stretch" },
  invites: { alignSelf: "stretch" },
  leave: { position: "absolute", top: 8, right: 14 },
  // zIndex keeps the sliding list above what fades in
  party: { alignSelf: "stretch", zIndex: 1 },
  // the background shows through the 1px gaps as dividers; the crown stays outside this view because it clips
  members: { gap: 1, overflow: "hidden", borderWidth: 1, borderColor: colors.line, borderRadius: radius.tile, backgroundColor: colors.line },
  footer: { alignItems: "center", gap: 10, paddingTop: 12, paddingBottom: 22, paddingHorizontal: 20 },
});
