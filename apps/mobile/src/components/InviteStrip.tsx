import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { inviteIndex, inviteSummary, type InvitePosition } from "../champSelect/derive";
import { useInviteCommand } from "../hooks/useInviteCommand";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { ChevronIcon } from "./ChevronIcon";
import { CloseIcon } from "./CloseIcon";
import { ConfirmDialog } from "./ConfirmDialog";

export function InviteStrip() {
  const invites = useSessionSelector((s) => s.state.invites);
  const inParty = useSessionSelector((s) => (s.state.lobby?.members.length ?? 0) > 1);
  const { run, pending, failed } = useInviteCommand();
  const [at, setAt] = useState<InvitePosition | null>(null);
  const [askingId, setAskingId] = useState<string | null>(null);

  const index = inviteIndex(invites, at);
  const invite = invites[index];
  // pins the invite on screen, so one arriving mid-tap can't take its place under the Join button
  if (invite ? at?.id !== invite.id || at.index !== index : at !== null) setAt(invite ? { id: invite.id, index } : null);
  if (!invite) return null;

  const busy = pending !== null;
  const failure = failed?.inviteId === invite.id ? failed : null;
  const from = invite.from ?? "Lobby invite";
  const note = failure?.message ?? (invite.canAccept ? inviteSummary(invite) : "Can't join");
  const joinLabel = pending === "acceptInvite" ? "Joining…" : failure?.name === "acceptInvite" ? "Retry" : "Join";
  const step = (to: number) => {
    const next = invites[to];
    if (next) setAt({ id: next.id, index: to });
  };
  const atStart = index === 0 || busy;
  const atEnd = index === invites.length - 1 || busy;
  return (
    <View style={styles.root}>
      <View style={styles.who}>
        <AppText numberOfLines={1} style={styles.name}>{from}</AppText>
        <AppText variant="dim" numberOfLines={1} style={[styles.note, failure && styles.error]}>{note}</AppText>
      </View>
      {invites.length > 1 ? (
        <View style={styles.pager}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous invite" disabled={atStart} onPress={() => step(index - 1)} style={styles.chevron}>
            <ChevronIcon direction="left" color={atStart ? colors.lineHi : colors.text} />
          </Pressable>
          <AppText variant="mono">{`${index + 1}/${invites.length}`}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Next invite" disabled={atEnd} onPress={() => step(index + 1)} style={styles.chevron}>
            <ChevronIcon direction="right" color={atEnd ? colors.lineHi : colors.text} />
          </Pressable>
        </View>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={`Decline invite from ${from}`} disabled={busy} onPress={() => void run("declineInvite", invite.id)} style={styles.decline}>
        <CloseIcon color={busy ? colors.lineHi : colors.dim} />
      </Pressable>
      <Button label={joinLabel} disabled={busy || !invite.canAccept} onPress={() => (inParty ? setAskingId(invite.id) : void run("acceptInvite", invite.id))} style={styles.join} />
      <ConfirmDialog
        visible={askingId === invite.id}
        title="Leave your lobby?"
        body={invite.from ? `Joining ${invite.from} takes you out of this one.` : "Joining takes you out of this one."}
        cancelLabel="Stay"
        confirmLabel="Join"
        onCancel={() => setAskingId(null)}
        onConfirm={() => {
          setAskingId(null);
          void run("acceptInvite", invite.id);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", marginHorizontal: 14, marginTop: 8, padding: 5, paddingLeft: 12, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.tile },
  who: { flex: 1 },
  name: { fontFamily: fonts.bold },
  note: { fontSize: 12.5 },
  error: { color: colors.errorText },
  pager: { flexDirection: "row", alignItems: "center" },
  chevron: { width: 28, height: 44, alignItems: "center", justifyContent: "center" },
  decline: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  join: { minWidth: 68, height: 44, marginLeft: 4, paddingVertical: 0, paddingHorizontal: 14 },
});
