import { Pressable, StyleSheet, View } from "react-native";
import type { Friend } from "@mental-illness/protocol";
import { useLobbyCommand } from "../hooks/useLobbyCommand";
import { friendStatus, friendTone, type FriendPlace } from "../lobby/party";
import { colors, fonts, radius, statusColors } from "../theme/tokens";
import { AppText } from "./AppText";
import { CheckIcon } from "./CheckIcon";
import { PlayerIcon } from "./PlayerIcon";
import { PlusIcon } from "./PlusIcon";
import { RetryIcon } from "./RetryIcon";

// blocked says why nobody can be invited right now
type Props = { friend: Friend; place: FriendPlace; blocked: string | null };

export function FriendRow({ friend, place, blocked }: Props) {
  const { run, pending, error } = useLobbyCommand();
  const settled = place === "joined" ? "In lobby" : place === "pending" ? "Invited" : blocked;
  const tone = friendTone(friend);
  const offline = tone === "offline";
  const declined = place === "declined";
  const label = pending ? "Inviting…" : declined ? "Again" : "Invite";
  const failed = error !== null && settled === null;
  return (
    <View style={[styles.root, offline && styles.offline]}>
      <View>
        <PlayerIcon iconId={friend.iconId} size={38} radius={radius.rs} />
        <View style={styles.dotRing}>
          <View style={[styles.dot, { backgroundColor: statusColors[tone].fill, borderColor: statusColors[tone].edge }]} />
        </View>
      </View>
      <View style={styles.text}>
        <AppText numberOfLines={1}>{friend.name}</AppText>
        <AppText variant="dim" numberOfLines={1} style={[styles.status, failed && styles.error]}>{failed ? error : declined ? "Declined" : friendStatus(friend)}</AppText>
      </View>
      {settled !== null ? (
        <View style={styles.action}>
          {place === "pending" ? <CheckIcon size={15} color={colors.dim} /> : null}
          <AppText variant="dim" style={styles.settled}>{settled}</AppText>
        </View>
      ) : offline ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label} ${friend.name}`}
          disabled={pending}
          hitSlop={6}
          onPress={() => void run({ name: "inviteFriend", puuid: friend.puuid })}
          style={({ pressed }) => [styles.action, styles.button, pressed && styles.pressed]}
        >
          {pending ? null : declined ? <RetryIcon size={15} color={colors.text} /> : <PlusIcon size={15} color={colors.text} />}
          <AppText style={[styles.buttonText, pending && styles.buttonBusy]}>{label}</AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56 },
  offline: { opacity: 0.5 },
  dotRing: { position: "absolute", right: -3, bottom: -3, padding: 2.5, borderRadius: 7.5, backgroundColor: colors.panel },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  text: { flex: 1 },
  status: { fontSize: 12.5 },
  error: { color: colors.errorText },
  action: { minWidth: 92, height: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  settled: { fontSize: 13 },
  button: { paddingHorizontal: 12, borderRadius: radius.r, backgroundColor: colors.line },
  buttonText: { fontFamily: fonts.bold, fontSize: 13 },
  buttonBusy: { color: colors.dim },
  pressed: { opacity: 0.6 },
});
