import { StyleSheet, View } from "react-native";
import type { LobbyMember } from "@mental-illness/protocol";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { RoleGlyph } from "./RoleGlyph";

type Props = { member: LobbyMember; name: string; clashing: boolean; single: boolean };

const SLOTS = [0, 1] as const;
const SINGLE_SLOT = [0] as const;

export function LobbyMemberRow({ member, name, clashing, single }: Props) {
  const { positions } = member;
  return (
    <View style={[styles.root, clashing && styles.clashing]}>
      <View style={[styles.dot, { backgroundColor: member.ready ? colors.good : colors.warn }]} />
      <AppText variant={member.isLocal ? "body" : "dim"} numberOfLines={1} style={styles.name}>
        {name}
      </AppText>
      {member.isLeader ? <AppText variant="mono">leader</AppText> : null}
      {positions
        ? (single ? SINGLE_SLOT : SLOTS).map((slot) => (
            <View key={slot} style={styles.role}>
              {/* fill has no second role: blank, not the "not picked" dash */}
              {slot === 1 && positions[0] === "fill" ? null : <RoleGlyph role={positions[slot]} size={20} color={colors.text} />}
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 50, paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.r, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel },
  clashing: { borderColor: colors.errorLine, backgroundColor: colors.errorBg },
  dot: { width: 8, height: 8, borderRadius: 4 },
  name: { flex: 1 },
  role: { width: 36, height: 36, borderRadius: radius.r, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel2, alignItems: "center", justifyContent: "center" },
});
