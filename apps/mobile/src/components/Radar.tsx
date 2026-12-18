import { StyleSheet, View } from "react-native";
import { colors } from "../theme/tokens";
import { RADAR_SIZE, Ripple } from "./Ripple";

const DELAYS = [0, 1070, 2130];

export function Radar() {
  return (
    <View style={styles.box}>
      {DELAYS.map((d) => (
        <Ripple key={d} delay={d} />
      ))}
      <View style={styles.core} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: RADAR_SIZE, height: RADAR_SIZE, alignItems: "center", justifyContent: "center" },
  core: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent },
});
