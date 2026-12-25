import { useState, type ComponentRef, type RefObject } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ChromaChoice } from "../champions/chromas";
import { colors, fonts } from "../theme/tokens";
import { ChromaDot } from "./ChromaDot";
import { ChromaPopup } from "./ChromaPopup";
import { ColorWheel } from "./ColorWheel";
import type { Anchor } from "./SpellMenu";

// `under` is what the popup opens below
type Props = { under: RefObject<ComponentRef<typeof View> | null>; championId: number; choices: readonly ChromaChoice[]; skinId: number; onChoose: (skinId: number) => void };

// A button showing the chroma in use, which opens the others.
export function ChromaPicker({ under, championId, choices, skinId, onChoose }: Props) {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const chosen = choices.find((c) => c.id === skinId);
  const selected = chosen ?? choices[0];
  if (!selected) return null;

  const open = () => under.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`Chroma: ${selected.label}. Change`} accessibilityState={{ expanded: anchor !== null }} onPress={open} hitSlop={8} style={styles.button}>
        <View style={styles.wheel}>
          <ColorWheel />
          <View style={styles.center}>
            <ChromaDot colors={selected.colors} size={14} />
          </View>
        </View>
        <Text style={styles.label} numberOfLines={1}>{selected.label}</Text>
        <Text style={styles.caret}>▾</Text>
      </Pressable>
      {anchor ? <ChromaPopup anchor={anchor} championId={championId} choices={choices} selected={selected} chosen={chosen !== undefined} onChoose={onChoose} onClose={() => setAnchor(null)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { position: "absolute", top: 10, right: 10, maxWidth: "60%", height: 30, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 4, paddingRight: 10, borderRadius: 15, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: "rgba(0,0,0,0.75)" },
  wheel: { width: 20, height: 20 },
  center: { position: "absolute", left: 3, top: 3 },
  label: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 11, color: colors.text },
  caret: { fontSize: 11, color: colors.dim },
});
