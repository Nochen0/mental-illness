import { StyleSheet, View } from "react-native";
import type { Lobby } from "@mental-illness/protocol";
import { lobbyInfo } from "../champSelect/derive";
import { AppText } from "./AppText";
import { SkillGapWarning } from "./SkillGapWarning";

// The height is fixed so the member list stays put when a warning comes or goes.
export function LobbyInfoRow({ lobby }: { lobby: Lobby }) {
  return (
    <View style={styles.root}>
      <AppText variant="mono" numberOfLines={1} style={styles.text}>{lobbyInfo(lobby)}</AppText>
      {lobby.largeSkillGap ? <SkillGapWarning /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: 32, flexDirection: "row", alignItems: "center", gap: 14, paddingLeft: 2 },
  text: { flexShrink: 1, fontSize: 11.5, letterSpacing: 0.6, textTransform: "uppercase" },
});
