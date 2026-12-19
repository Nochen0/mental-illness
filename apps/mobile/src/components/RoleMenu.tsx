import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { roleName } from "../champSelect/derive";
import { colors, fonts, radius } from "../theme/tokens";
import { RoleGlyph } from "./RoleGlyph";
import type { Anchor } from "./SpellMenu";

type Props = { anchor: Anchor; title: string; roles: readonly string[]; current: string | null; other: string | null; onChoose: (role: string) => void; onClose: () => void };

const WIDTH = 228;
const PADDING = 10;
const GAP = 8;
const OPTION = (WIDTH - PADDING * 2 - GAP * 2) / 3;

// Opens upward from the slot button. In a Modal because Android does not deliver touches to views outside their parent's bounds.
export function RoleMenu({ anchor, title, roles, current, other, onChoose, onClose }: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const [height, setHeight] = useState<number | null>(null);

  const left = Math.min(Math.max(8, anchor.x + anchor.width / 2 - WIDTH / 2), windowWidth - WIDTH - 8);
  const top = height === null ? 0 : Math.max(8, anchor.y - height - 8);

  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[styles.menu, { left, top, opacity: height === null ? 0 : 1 }]}
          // taps on the menu itself must not reach the scrim
          onStartShouldSetResponder={() => true}
        >
          <Text style={styles.title}>{title}</Text>
          <View style={styles.grid}>
            {roles.map((role) => (
              <Pressable key={role} accessibilityRole="button" accessibilityLabel={roleName(role) ?? role} onPress={() => onChoose(role)} style={{ width: OPTION }}>
                <View style={[styles.option, { height: OPTION }, role === current && styles.current]}>
                  <RoleGlyph role={role} size={24} color={role === current ? colors.text : colors.dim} />
                  {role === other ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>OTHER</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.name, role === current && styles.nameCurrent]}>{roleName(role) ?? role}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  menu: { position: "absolute", width: WIDTH, padding: PADDING, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 10 },
  title: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.dim, textTransform: "uppercase", marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  option: { borderRadius: radius.r, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel2, alignItems: "center", justifyContent: "center" },
  current: { borderColor: colors.accent, borderWidth: 2 },
  badge: { position: "absolute", top: 3, right: 3, backgroundColor: colors.accent, borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1 },
  badgeText: { fontFamily: fonts.monoBold, fontSize: 8.5, color: colors.accentText },
  name: { fontFamily: fonts.semibold, fontSize: 10, color: colors.dim, textAlign: "center", marginTop: 3 },
  nameCurrent: { color: colors.text },
});
