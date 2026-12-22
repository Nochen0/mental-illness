import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "../../components/AppText";

type Props = { title: string; subtitle?: string; disabledReason?: string | null; children: ReactNode };

// A titled group of rows. With a disabledReason the rows stay visible but can't be touched.
export function SettingsSection({ title, subtitle, disabledReason, children }: Props) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? <AppText variant="mono" numberOfLines={1} style={styles.subtitle}>{subtitle}</AppText> : null}
      </View>
      {disabledReason ? <AppText variant="dim" style={styles.reason}>{disabledReason}</AppText> : null}
      <View style={[styles.rows, disabledReason ? styles.disabled : null]} pointerEvents={disabledReason ? "none" : "auto"}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  subtitle: { flexShrink: 1 },
  reason: { fontSize: 12.5 },
  rows: { gap: 8 },
  disabled: { opacity: 0.45 },
});
