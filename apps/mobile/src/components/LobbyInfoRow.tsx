import { StyleSheet, View } from "react-native";
import type { Lobby } from "@mental-illness/protocol";
import { lobbyInfo, lobbyTitle } from "../champSelect/derive";
import { AppText } from "./AppText";
import { LobbyWarning } from "./LobbyWarning";

// The height is fixed so the member list stays put when a warning comes or goes.
export function LobbyInfoRow({ lobby }: { lobby: Lobby }) {
  return (
    <View style={styles.root}>
      <AppText variant="mono" numberOfLines={1} style={styles.text}>{lobbyInfo(lobby)}</AppText>
      {lobby.rankGapTooLarge ? <LobbyWarning tone="bad" title="Rank difference too large" body={`You can't queue together in ${lobbyTitle(lobby)}.`} /> : null}
      {lobby.largeSkillGap ? <LobbyWarning tone="warn" title="Large skill gap" body="This may result in more difficult matchups." /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 32, flexDirection: "row", alignItems: "center", gap: 14, paddingLeft: 2 },
  text: { flexShrink: 1, fontSize: 11.5, letterSpacing: 0.6, textTransform: "uppercase" },
});
