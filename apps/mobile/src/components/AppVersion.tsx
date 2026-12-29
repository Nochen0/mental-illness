import { PROTOCOL_VERSION } from "@mental-illness/protocol";
import { nativeApplicationVersion } from "expo-application";
import { StyleSheet, Text } from "react-native";
import { colors, fonts } from "../theme/tokens";

export function AppVersion() {
  return <Text selectable style={styles.version}>{`Version ${nativeApplicationVersion} · Protocol ${PROTOCOL_VERSION}`}</Text>;
}

const styles = StyleSheet.create({
  version: { fontFamily: fonts.mono, fontSize: 11, color: colors.dim, textAlign: "center" },
});
