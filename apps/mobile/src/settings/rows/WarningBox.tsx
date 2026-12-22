import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "../../components/AppText";
import { colors, fonts, radius } from "../../theme/tokens";

type Props = { title: string; children: ReactNode; footer?: ReactNode };

export function WarningBox({ title, children, footer }: Props) {
  return (
    <View style={styles.box} accessibilityRole="alert">
      <AppText style={styles.title}>{title}</AppText>
      {children}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 12, borderRadius: radius.rs, borderWidth: 1, borderColor: colors.warn, backgroundColor: "rgba(240,163,60,0.08)" },
  title: { fontFamily: fonts.bold, fontSize: 13, color: colors.warn },
});
