import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { session } from "../app/services";
import { AppText } from "../components/AppText";
import { Radar } from "../components/Radar";
import { colors, fonts } from "../theme/tokens";

type Props = { title?: string; subtitle?: string };

const confirmUnpair = () =>
  Alert.alert("Unpair this phone?", "You will need to scan a new code to connect again.", [
    { text: "Cancel", style: "cancel" },
    { text: "Unpair", style: "destructive", onPress: () => void session.unpair() },
  ]);

export function IdleScreen({ title = "Ready when you are", subtitle = "Start a game in the League client." }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <Radar />
        <AppText variant="title">{title}</AppText>
        <AppText variant="dim">{subtitle}</AppText>
      </View>
      <View style={styles.footer}>
        <Pressable onPress={confirmUnpair} hitSlop={10}>
          <Text style={styles.unpair}>Unpair this phone</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  footer: { alignItems: "center", gap: 10, paddingBottom: 22 },
  unpair: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.dim, textDecorationLine: "underline" },
});
