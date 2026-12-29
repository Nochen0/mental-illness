import { Pressable, StyleSheet, View } from "react-native";
import type { LobbyInvitee } from "@mental-illness/protocol";
import { useLobbyCommand } from "../hooks/useLobbyCommand";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { PendingDots } from "./PendingDots";
import { PlayerIcon } from "./PlayerIcon";
import { RetryIcon } from "./RetryIcon";

type Props = { invitee: LobbyInvitee; canInvite: boolean };

export function InviteeTile({ invitee, canInvite }: Props) {
  const { run, pending, error } = useLobbyCommand();
  const name = invitee.name ?? "Player";
  const waiting = pending || invitee.state === "pending";
  const canRetry = canInvite && !waiting;
  return (
    <Pressable
      accessibilityRole={canRetry ? "button" : undefined}
      accessibilityLabel={waiting ? `${name}, invited` : `${name} declined${canRetry ? ", invite again" : ""}`}
      disabled={!canRetry}
      onPress={() => void run({ name: "inviteFriend", puuid: invitee.puuid })}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <View style={[styles.box, waiting && styles.waiting]}>
        <View style={!waiting && styles.grey}>
          <PlayerIcon iconId={invitee.iconId} size={50} radius={radius.r - 1} opacity={waiting ? 0.35 : 0.25} />
        </View>
        {waiting ? <PendingDots /> : null}
        {canRetry ? (
          <View style={styles.retry}>
            <RetryIcon color={colors.dim} />
          </View>
        ) : null}
      </View>
      <AppText variant="dim" numberOfLines={1} style={[styles.name, error !== null && !waiting && styles.error]}>{error !== null && !waiting ? error : name}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { width: 68, alignItems: "center", gap: 6 },
  pressed: { opacity: 0.6 },
  box: { width: 52, height: 52, borderRadius: radius.r, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  waiting: { borderColor: colors.lineHi },
  // Android 12 and up; elsewhere the picture is only faded
  grey: { filter: [{ grayscale: 1 }] },
  retry: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  name: { maxWidth: "100%", fontFamily: fonts.semibold, fontSize: 11.5 },
  error: { color: colors.errorText },
});
