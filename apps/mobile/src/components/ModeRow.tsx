import { Pressable, StyleSheet } from "react-native";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";
import { ChevronIcon } from "./ChevronIcon";

type Props = { label: string; expanded: boolean; disabled?: boolean; onPress: () => void };

export function ModeRow({ label, expanded, disabled = false, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Game mode: ${label}`} accessibilityState={{ expanded, disabled }} disabled={disabled} onPress={onPress} style={styles.root}>
      <AppText numberOfLines={1} style={styles.label}>{label}</AppText>
      {disabled ? null : (
        <>
          <AppText variant="mono">{expanded ? "Close" : "Change"}</AppText>
          <ChevronIcon direction={expanded ? "down" : "up"} color={colors.dim} />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { height: 46, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10 },
  label: { flex: 1, fontFamily: fonts.semibold },
});
