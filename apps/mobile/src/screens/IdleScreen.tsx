import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { PcLink } from "../components/PcLink";
import { Radar } from "../components/Radar";

type Props = { title?: string; subtitle?: string; children?: ReactNode };

export function IdleScreen({ title = "Ready when you are", subtitle = "Start a game in the League client.", children }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <Radar />
        <AppText variant="title">{title}</AppText>
        <AppText variant="dim">{subtitle}</AppText>
      </View>
      <View style={styles.footer}>
        {children}
        <PcLink />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  footer: { alignItems: "center", gap: 10, paddingBottom: 22, paddingHorizontal: 20 },
});
