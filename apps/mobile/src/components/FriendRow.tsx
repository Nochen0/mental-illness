import { StyleSheet, View } from "react-native";
import type { Friend } from "@mental-illness/protocol";
import { useLobbyCommand } from "../hooks/useLobbyCommand";
import { friendStatus, type FriendPlace } from "../lobby/party";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { PlayerIcon } from "./PlayerIcon";

// blocked says why nobody can be invited right now
type Props = { friend: Friend; place: FriendPlace; blocked: string | null };

export function FriendRow({ friend, place, blocked }: Props) {
  const { run, pending, error } = useLobbyCommand();
  const settled = place === "joined" ? "In lobby" : place === "pending" ? "Invited" : blocked;
  const failed = error !== null && settled === null;
  return (
    <View style={styles.root}>
      <View>
        <PlayerIcon iconId={friend.iconId} size={38} radius={radius.rs} />
        <View style={[styles.dot, { backgroundColor: friend.availability === "chat" ? colors.good : colors.warn }]} />
      </View>
      <View style={styles.text}>
        <AppText numberOfLines={1}>{friend.name}</AppText>
        <AppText variant="dim" numberOfLines={1} style={[styles.status, failed && styles.error]}>{failed ? error : place === "declined" ? "Declined" : friendStatus(friend)}</AppText>
      </View>
      {settled !== null ? (
        <AppText variant="dim" style={styles.settled}>{settled}</AppText>
      ) : (
        <Button label={pending ? "Inviting…" : place === "declined" ? "Again" : "Invite"} variant="ghost" disabled={pending} onPress={() => void run({ name: "inviteFriend", puuid: friend.puuid })} style={styles.button} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56 },
  dot: { position: "absolute", right: -2, bottom: -2, width: 11, height: 11, borderRadius: 3, borderWidth: 2, borderColor: colors.panel },
  text: { flex: 1 },
  status: { fontSize: 12.5 },
  error: { color: colors.errorText },
  settled: { minWidth: 84, fontSize: 13, textAlign: "center" },
  button: { minWidth: 84, height: 40, paddingVertical: 0, paddingHorizontal: 12 },
});
