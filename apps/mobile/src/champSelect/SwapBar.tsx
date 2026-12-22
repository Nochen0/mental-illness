import { SWAP_TIMEOUT_MS } from "@mental-illness/protocol";
import { StyleSheet, View } from "react-native";
import { useTimeLeft } from "../hooks/useTimeLeft";

export function SwapBar({ endAt, color }: { endAt: number; color: string }) {
  const left = useTimeLeft(endAt);
  return <View style={[styles.bar, { backgroundColor: color, width: `${Math.min(100, (left / SWAP_TIMEOUT_MS) * 100)}%` }]} />;
}

const styles = StyleSheet.create({ bar: { position: "absolute", left: 0, bottom: 0, height: 3 } });
