import type { Skin } from "@mental-illness/protocol";
import { useEffect, useRef } from "react";
import { FlatList, StyleSheet } from "react-native";
import { championLoadingUrl, type Champion } from "../champions/ddragon";
import { skinNumber } from "../champions/skins";
import { SKIN_CARD_WIDTH, SkinCard } from "./SkinCard";

const GAP = 6;
const STEP = SKIN_CARD_WIDTH + GAP;

type Props = { champion: Champion; skins: readonly Skin[]; page: number; chosenPage: number; onPage: (page: number) => void };

// Every skin as a small card, to jump to one without swiping through the others.
export function SkinDeck({ champion, skins, page, chosenPage, onPage }: Props) {
  const list = useRef<FlatList<Skin>>(null);

  useEffect(() => {
    list.current?.scrollToIndex({ index: page, viewPosition: 0.5 });
  }, [page]);

  return (
    <FlatList
      ref={list}
      data={skins}
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      getItemLayout={(_, index) => ({ length: STEP, offset: STEP * index, index })}
      keyExtractor={(skin) => String(skin.id)}
      renderItem={({ item, index }) => (
        <SkinCard index={index} uri={championLoadingUrl(champion, skinNumber(item.id))} name={item.name} locked={!item.unlocked} viewed={index === page} chosen={index === chosenPage} onPress={onPage} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { gap: GAP },
});
