import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ChromaChoice } from "../champions/chromas";
import { useChromaPreviews } from "../hooks/useChromaPreviews";
import { colors, fonts } from "../theme/tokens";
import { ChromaStage } from "./ChromaStage";
import { ChromaSwatch } from "./ChromaSwatch";
import type { Anchor } from "./SpellMenu";

type Props = { anchor: Anchor; championId: number; choices: readonly ChromaChoice[]; selected: ChromaChoice; chosen: boolean; onChoose: (skinId: number) => void; onClose: () => void };

const GAP = 10;

// Opens under the splash, which stays undimmed so the skin art can be compared with the model.
export function ChromaPopup({ anchor, championId, choices, selected, chosen, onChoose, onClose }: Props) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState<number | null>(null);
  const { preview, retry } = useChromaPreviews(championId, choices.map((c) => c.id));

  const below = anchor.y + anchor.height + GAP;
  // slides up over the splash only on screens too short for it
  const top = height === null ? below : Math.min(below, windowHeight - insets.bottom - height - 8);

  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onClose}>
      <Pressable style={styles.outside} onPress={onClose} accessibilityLabel="Close chromas" />
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={[styles.popup, { top, left: anchor.x, width: anchor.width, opacity: height === null ? 0 : 1 }]}>
        {top === below ? <View style={styles.notch} /> : null}
        <ChromaStage preview={preview(selected.id)} label={selected.label} onRetry={retry} />
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
          <Text style={styles.cross}>×</Text>
        </Pressable>
        <View style={styles.title}>
          <Text style={styles.name} numberOfLines={1}>{selected.label}</Text>
          {chosen ? <Text style={styles.meta}>CHOSEN</Text> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatches}>
          {choices.map((c) => (
            <ChromaSwatch key={c.id} id={c.id} label={c.label} colors={c.colors} selected={c.id === selected.id} loading={preview(c.id).status === "loading"} onPress={onChoose} />
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  outside: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  popup: { position: "absolute", padding: 10, gap: 10, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 14, elevation: 16, shadowColor: "#000", shadowOpacity: 0.8, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
  notch: { position: "absolute", top: -7, right: 38, width: 12, height: 12, backgroundColor: colors.panel, borderTopWidth: 1, borderLeftWidth: 1, borderColor: colors.lineHi, transform: [{ rotate: "45deg" }] },
  close: { position: "absolute", top: 16, right: 16, width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: "rgba(0,0,0,0.75)", alignItems: "center", justifyContent: "center" },
  cross: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 18, color: colors.text },
  title: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  name: { flexShrink: 1, fontFamily: fonts.black, fontSize: 16, color: colors.text },
  meta: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.dim },
  swatches: { gap: 8 },
});
