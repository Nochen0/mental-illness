import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";

type Props = { label: string; onPress: () => void; variant?: "primary" | "ghost"; disabled?: boolean; color?: string; textColor?: string; style?: StyleProp<ViewStyle> };

export function Button({ label, onPress, variant = "primary", disabled = false, color, textColor, style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[variant], color && variant === "primary" && !disabled && { backgroundColor: color }, disabled && styles.disabled, pressed && !disabled && styles.pressed, style]}
    >
      <Text style={[styles.text, textColor && !disabled && { color: textColor }, variant === "ghost" && styles.ghostText, disabled && styles.disabledText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { paddingVertical: 15, paddingHorizontal: 22, borderRadius: radius.r, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: colors.accent },
  ghost: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.lineHi },
  disabled: { backgroundColor: colors.panel2, borderColor: colors.line },
  pressed: { opacity: 0.85 },
  text: { fontFamily: fonts.black, fontSize: 15, color: colors.accentText, letterSpacing: 0.3 },
  ghostText: { color: colors.text, fontFamily: fonts.bold },
  disabledText: { color: colors.dim },
});
