import { useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { roleName } from "../champSelect/derive";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import type { Anchor } from "./SpellMenu";
import { RoleGlyph } from "./RoleGlyph";

type Props = { label: string; role: string | null; open: boolean; disabled?: boolean; onPress: (anchor: Anchor) => void };

export function RoleSlotButton({ label, role, open, disabled = false, onPress }: Props) {
  const box = useRef<ComponentRef<typeof View>>(null);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} role: ${(role && roleName(role)) || "none"}`}
      disabled={disabled}
      onPress={() => box.current?.measureInWindow((x, y, width, height) => onPress({ x, y, width, height }))}
      style={[styles.root, disabled && styles.disabled]}
    >
      <View ref={box} collapsable={false} style={[styles.box, open && styles.open]}>
        {disabled ? null : <RoleGlyph role={role} size={26} color={role ? colors.text : colors.dim} />}
      </View>
      <AppText variant="mono">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: 5 },
  disabled: { opacity: 0.4 },
  box: { width: 56, height: 56, borderRadius: radius.r, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi },
  open: { borderColor: colors.accent, borderWidth: 2 },
});
