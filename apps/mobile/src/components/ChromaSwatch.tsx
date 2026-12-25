import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { colors } from "../theme/tokens";
import { ChromaDot } from "./ChromaDot";

type Props = { id: number; label: string; colors: readonly string[]; selected: boolean; loading: boolean; onPress: (id: number) => void };

// quick loads show no spinner at all
const SPINNER_AFTER_MS = 1500;

export function ChromaSwatch({ id, label, colors: swatch, selected, loading, onPress }: Props) {
  const [late, setLate] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLate(true), SPINNER_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [loading]);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, busy: loading }} onPress={() => onPress(id)} style={[styles.swatch, selected && styles.selected]}>
      <ChromaDot colors={swatch} size={30} />
      {late ? (
        <View style={styles.spinner} pointerEvents="none">
          <ActivityIndicator size={38} color={colors.text} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  selected: { borderColor: colors.accent },
  spinner: { position: "absolute", left: -2, right: -2, top: -2, bottom: -2, alignItems: "center", justifyContent: "center" },
});
