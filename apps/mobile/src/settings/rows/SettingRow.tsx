import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "../../components/AppText";
import { colors, fonts, radius } from "../../theme/tokens";

type Props = { label: string; description?: ReactNode; control?: ReactNode; children?: ReactNode };

// The card every setting sits in: label and description on the left, a control on the right, anything wider below.
export function SettingRow({ label, description, control, children }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <View style={styles.text}>
          <AppText style={styles.label}>{label}</AppText>
          {description ? <AppText variant="dim" style={styles.description}>{description}</AppText> : null}
        </View>
        {control}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 12, padding: 14, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.r },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 3 },
  label: { fontFamily: fonts.semibold },
  description: { fontSize: 12, lineHeight: 17 },
});
