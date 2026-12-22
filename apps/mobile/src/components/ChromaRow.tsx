import type { Skin } from "@mental-illness/protocol";
import { ScrollView, StyleSheet } from "react-native";
import { chromaLabel } from "../champions/skins";
import { ChromaChip } from "./ChromaChip";

type Props = { skin: Skin; selectedId: number; onChoose: (skinId: number) => void };

const PLAIN: readonly string[] = [];

// The skin without a chroma, then each of its chromas; the ones I don't own are greyed.
export function ChromaRow({ skin, selectedId, onChoose }: Props) {
  return (
    <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <ChromaChip label="Default" swatch={PLAIN} selected={selectedId === skin.id} locked={!skin.unlocked} onPress={() => onChoose(skin.id)} />
      {skin.chromas.map((chroma, i) => (
        <ChromaChip
          key={chroma.id}
          label={chromaLabel(chroma.name, skin.name) || `Chroma ${i + 1}`}
          swatch={chroma.colors}
          selected={selectedId === chroma.id}
          locked={!chroma.unlocked}
          onPress={() => onChoose(chroma.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
});
