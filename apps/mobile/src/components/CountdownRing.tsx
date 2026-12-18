import { StyleSheet, Text, View } from "react-native";
import { useCountdown } from "../hooks/useCountdown";
import { colors, fonts } from "../theme/tokens";
import { Ring } from "./Ring";

type Props = { msLeft: number; totalMs: number; size?: number; stroke?: number; color?: string };

// Owns the ticking state, so only this ring rerenders every quarter second.
export function CountdownRing({ msLeft, totalMs, size = 56, stroke = 4, color }: Props) {
  const left = useCountdown(msLeft);
  return (
    <View style={{ width: size, height: size }}>
      <Ring size={size} stroke={stroke} progress={totalMs > 0 ? left / totalMs : 0} color={color} />
      <View style={styles.center}>
        <Text style={[styles.digits, { fontSize: size * 0.32 }]}>{Math.ceil(left / 1000)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  digits: { fontFamily: fonts.monoBold, color: colors.text },
});
