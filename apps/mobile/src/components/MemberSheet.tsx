import { useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import type { LobbyMember } from "@mental-illness/protocol";
import { useLobbyCommand } from "../hooks/useLobbyCommand";
import type { MemberActions } from "../lobby/party";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";
import { ConfirmDialog } from "./ConfirmDialog";
import { Sheet } from "./Sheet";

type Props = { member: LobbyMember; name: string; actions: MemberActions; onClose: () => void };
type Asking = "kickMember" | "promoteMember";

export function MemberSheet({ member, name, actions, onClose }: Props) {
  const { run, pending, error } = useLobbyCommand();
  const [asking, setAsking] = useState<Asking | null>(null);
  const { puuid, canInvite } = member;
  const confirm = async (command: Asking) => {
    setAsking(null);
    if (await run({ name: command, puuid })) onClose();
  };
  const kicking = asking === "kickMember";
  return (
    <Sheet visible onClose={onClose}>
      <AppText variant="heading" numberOfLines={1}>{name}</AppText>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      <View>
        {actions.toggleInvites ? (
          <View style={styles.action}>
            <AppText style={styles.label}>Can invite others</AppText>
            <Switch
              accessibilityLabel="Can invite others"
              value={canInvite}
              disabled={pending}
              onValueChange={(value) => void run({ name: "setMemberCanInvite", puuid, canInvite: value })}
              trackColor={{ false: colors.line, true: colors.accent }}
              thumbColor={colors.text}
            />
          </View>
        ) : null}
        {actions.promote ? (
          <Pressable accessibilityRole="button" disabled={pending} onPress={() => setAsking("promoteMember")} style={styles.action}>
            <AppText style={styles.label}>Make leader</AppText>
          </Pressable>
        ) : null}
        {actions.kick ? (
          <Pressable accessibilityRole="button" disabled={pending} onPress={() => setAsking("kickMember")} style={styles.action}>
            <AppText style={[styles.label, styles.error]}>Kick from lobby</AppText>
          </Pressable>
        ) : null}
      </View>
      <ConfirmDialog
        visible={asking !== null}
        title={kicking ? `Kick ${name}?` : `Make ${name} leader?`}
        body={kicking ? "You can invite them again." : "You won't be able to start the queue or kick anyone."}
        cancelLabel="Cancel"
        confirmLabel={kicking ? "Kick" : "Make leader"}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (asking) void confirm(asking);
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { fontFamily: fonts.semibold },
  error: { color: colors.errorText },
});
