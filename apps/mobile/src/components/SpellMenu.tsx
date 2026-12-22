import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { colors, fonts } from "../theme/tokens";
import { canPick, SPELLS, spellIconUrl, type SpellPair } from "../spells/spells";
import { SpellOption } from "./SpellOption";

export type Anchor = { x: number; y: number; width: number; height: number };

type Props = {
  anchor: Anchor;
  slot: 0 | 1;
  slots: SpellPair;
  position: string;
  keyLabel: string | null;
  version: string | null;
  icons: Readonly<Record<string, string>>;
  onChoose: (spellId: number) => void;
  onClose: () => void;
};

const WIDTH = 252;
const PADDING = 10;
const GAP = 8;
const OPTION = (WIDTH - PADDING * 2 - GAP * 2) / 3;

// A menu that opens upward from the spell row. It lives in a Modal because Android does not deliver touches to views
// that sit outside their parent's bounds, and the menu is above the row.
export function SpellMenu({ anchor, slot, slots, position, keyLabel, version, icons, onChoose, onClose }: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const [height, setHeight] = useState<number | null>(null);

  const right = Math.max(8, windowWidth - (anchor.x + anchor.width));
  const top = height === null ? 0 : Math.max(8, anchor.y - height - 8);

  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[styles.menu, { right, top, opacity: height === null ? 0 : 1 }]}
          // taps on the menu itself must not reach the scrim
          onStartShouldSetResponder={() => true}
        >
          <Text style={styles.title}>{slot === 0 ? "First spell" : "Second spell"}{keyLabel ? ` · ${keyLabel}` : ""}</Text>
          <View style={styles.grid}>
            {SPELLS.map((spell) => (
              <SpellOption
                key={spell.id}
                name={spell.name}
                iconUrl={version ? spellIconUrl(version, spell, icons) : null}
                size={OPTION}
                current={slots[slot] === spell.id}
                other={slots[1 - slot] === spell.id}
                disabled={!canPick(spell.id, position)}
                onPress={() => onChoose(spell.id)}
              />
            ))}
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  menu: { position: "absolute", width: WIDTH, padding: PADDING, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 10 },
  title: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.dim, textTransform: "uppercase", marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
});
