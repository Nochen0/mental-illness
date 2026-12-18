import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { colors } from "../theme/tokens";

type Props = { title: string; body?: string; busy?: boolean; children?: ReactNode };

// Used for connecting, unsupported modes and the rejected states: a title, a line of text, maybe a button.
export function MessageScreen({ title, body, busy = false, children }: Props) {
  return (
    <View style={styles.root}>
      {busy ? <ActivityIndicator color={colors.accent} /> : null}
      <AppText variant="title">{title}</AppText>
      {body ? <AppText variant="dim" style={styles.body}>{body}</AppText> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 28 },
  body: { textAlign: "center", maxWidth: 290 },
});
