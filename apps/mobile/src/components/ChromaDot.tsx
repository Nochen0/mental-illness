import { StyleSheet, View } from "react-native";
import { colors } from "../theme/tokens";

type Props = { colors: readonly string[]; size: number };

// A chroma's one or two colours; grey for the skin without a chroma.
export function ChromaDot({ colors: swatch, size }: Props) {
  const first = swatch[0] ?? colors.lineHi;
  return (
    <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={[styles.half, { backgroundColor: first }]} />
      <View style={[styles.half, { backgroundColor: swatch[1] ?? first }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { flexDirection: "row", overflow: "hidden", borderWidth: 1, borderColor: colors.lineHi },
  half: { flex: 1 },
});
