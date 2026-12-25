import type { Ward } from "@mental-illness/protocol";
import { useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { colors, fonts } from "../theme/tokens";
import type { Anchor } from "./SpellMenu";
import { WardOption } from "./WardOption";

type Props = { anchor: Anchor; wards: Ward[]; selectedId: number | null; onChoose: (wardId: number) => void; onClose: () => void };

const WIDTH = 252;
const PADDING = 10;
const GAP = 8;
const COLUMNS = 4;
const OPTION = Math.floor((WIDTH - 2 - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
const MAX_GRID_HEIGHT = 300;

// Like SpellMenu, but scrolling, since an account can own many wards.
export function WardMenu({ anchor, wards, selectedId, onChoose, onClose }: Props) {
  const { width: windowWidth } = useWindowDimensions();
  const [height, setHeight] = useState<number | null>(null);

  const right = Math.max(8, windowWidth - (anchor.x + anchor.width));
  const top = height === null ? 0 : Math.max(8, anchor.y - height - 8);
  const selected = wards.find((w) => w.id === selectedId);

  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onClose}>
      {/* the scrim is a sibling, not a parent, so it cannot take the list's scroll gestures */}
      <Pressable style={styles.scrim} onPress={onClose} />
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={[styles.menu, { right, top, opacity: height === null ? 0 : 1 }]}>
        <Text style={styles.title} numberOfLines={1}>{selected ? selected.name : "Ward"}</Text>
        <FlatList
          data={wards}
          keyExtractor={(ward) => String(ward.id)}
          numColumns={COLUMNS}
          style={{ maxHeight: Math.min(MAX_GRID_HEIGHT, anchor.y - 60) }}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.line}
          renderItem={({ item }) => <WardOption ward={item} size={OPTION} current={item.id === selectedId} onPress={() => onChoose(item.id)} />}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.5)" },
  menu: { position: "absolute", width: WIDTH, padding: PADDING, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 10 },
  title: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.dim, textTransform: "uppercase", marginBottom: 8 },
  grid: { gap: GAP },
  line: { gap: GAP },
});
