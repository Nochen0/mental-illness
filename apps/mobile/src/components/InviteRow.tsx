import { LinearGradient } from "expo-linear-gradient";
import { ScrollView, StyleSheet, View } from "react-native";
import type { Lobby } from "@mental-illness/protocol";
import { canInviteNow, waitingFirst } from "../lobby/party";
import { colors } from "../theme/tokens";
import { InviteeTile } from "./InviteeTile";
import { InviteFriendsButton } from "./InviteFriendsButton";

// how many tiles fit across a narrow phone, the invite button included
const FITTING = 4;
const FADE = [`${colors.bg}00`, colors.bg] as const;

// One line however many are invited: the button stays put and the people scroll.
export function InviteRow({ lobby }: { lobby: Lobby }) {
  const canInvite = canInviteNow(lobby);
  const scrolls = lobby.invited.length + (canInvite ? 1 : 0) > FITTING;
  return (
    <View style={styles.root}>
      {canInvite ? <InviteFriendsButton /> : null}
      {lobby.invited.length > 0 ? (
        <View style={[styles.people, scrolls && styles.bleed]}>
          <ScrollView horizontal scrollEnabled={scrolls} showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={[styles.content, scrolls && styles.padded]}>
            {waitingFirst(lobby.invited).map((invitee) => (
              <InviteeTile key={invitee.puuid} invitee={invitee} canInvite={canInvite} />
            ))}
          </ScrollView>
          {scrolls ? <LinearGradient colors={FADE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fade} pointerEvents="none" /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", justifyContent: "center", marginTop: 8 },
  people: { flexShrink: 1 },
  // runs to the screen edge, past the lobby's side padding
  bleed: { marginRight: -20 },
  scroll: { flexGrow: 0 },
  content: { gap: 6 },
  padded: { paddingLeft: 6, paddingRight: 44 },
  fade: { position: "absolute", top: 0, bottom: 0, right: 0, width: 44 },
});
