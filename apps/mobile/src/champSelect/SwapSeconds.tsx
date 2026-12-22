import { StyleSheet, Text } from "react-native";
import { useTimeLeft } from "../hooks/useTimeLeft";
import { fonts } from "../theme/tokens";

export function SwapSeconds({ endAt, color }: { endAt: number; color: string }) {
  const left = useTimeLeft(endAt);
  return <Text style={[styles.text, { color }]}>{Math.ceil(left / 1000)}s</Text>;
}

const styles = StyleSheet.create({ text: { minWidth: 28, textAlign: "right", fontFamily: fonts.monoBold, fontSize: 13 } });
