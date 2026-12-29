import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { LobbyMember } from "@mental-illness/protocol";
import type { MemberActions } from "../lobby/party";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";
import { ChevronIcon } from "./ChevronIcon";
import { MemberSheet } from "./MemberSheet";
import { RoleGlyph } from "./RoleGlyph";

type Props = { member: LobbyMember; name: string; rank: string | null; clashing: boolean; single: boolean; actions: MemberActions | null };

const SLOTS = [0, 1] as const;
const SINGLE_SLOT = [0] as const;

export function LobbyMemberRow({ member, name, rank, clashing, single, actions }: Props) {
  const [open, setOpen] = useState(false);
  const { positions } = member;
  return (
    <Pressable
      accessible={actions !== null}
      accessibilityRole={actions ? "button" : undefined}
      accessibilityLabel={actions ? `Manage ${name}` : undefined}
      disabled={actions === null}
      onPress={() => setOpen(true)}
      style={({ pressed }) => [styles.root, pressed && styles.pressed, clashing && styles.clashing]}
    >
      <View style={[styles.dot, { backgroundColor: member.ready ? colors.good : colors.warn }]} />
      <View style={styles.who}>
        <AppText variant={member.isLocal ? "body" : "dim"} numberOfLines={1} style={styles.name}>
          {name}
        </AppText>
        {actions ? <ChevronIcon size={14} direction="right" color={colors.dim} /> : null}
      </View>
      {rank ? <AppText variant="dim" numberOfLines={1} style={styles.rank}>{rank}</AppText> : null}
      {positions
        ? (single ? SINGLE_SLOT : SLOTS).map((slot) => (
            <View key={slot} style={[styles.role, slot === 1 && styles.secondary]}>
              {/* fill has no second role: blank, not the "not picked" dash */}
              {slot === 1 && positions[0] === "fill" ? null : <RoleGlyph role={positions[slot]} size={20} color={colors.text} />}
            </View>
          ))
        : null}
      {open && actions ? <MemberSheet member={member} name={name} actions={actions} onClose={() => setOpen(false)} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingVertical: 6, paddingHorizontal: 14, backgroundColor: colors.panel },
  clashing: { backgroundColor: colors.errorBg },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pressed: { backgroundColor: colors.panel2 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4 },
  name: { flexShrink: 1 },
  rank: { fontFamily: fonts.rank, fontSize: 11 },
  role: { width: 20, alignItems: "center" },
  secondary: { opacity: 0.5 },
});
