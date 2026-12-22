import type { Skin } from "@mental-illness/protocol";
import { useEffect, useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { championSplashUrl, type Champion } from "../champions/ddragon";
import { skinNumber } from "../champions/skins";
import { colors, fonts } from "../theme/tokens";
import { SkinSlide } from "./SkinSlide";

type Props = { champion: Champion; skins: readonly Skin[]; page: number; width: number; onPage: (page: number) => void };

// The splash art as a swipeable row, one skin per page, with arrows.
export function SkinPager({ champion, skins, page, width, onPage }: Props) {
  const list = useRef<FlatList<Skin>>(null);
  const shown = useRef(page);

  // only for pages chosen elsewhere (arrows, the deck, the PC); a swipe is already there. Long jumps skip the slide
  useEffect(() => {
    if (shown.current === page) return;
    const animated = Math.abs(page - shown.current) === 1;
    shown.current = page;
    list.current?.scrollToOffset({ offset: page * width, animated });
  }, [page, width]);

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next === shown.current || !skins[next]) return;
    shown.current = next;
    onPage(next);
  };

  return (
    <View style={styles.fill}>
      <FlatList
        ref={list}
        data={skins}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={page}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        keyExtractor={(skin) => String(skin.id)}
        renderItem={({ item }) => <SkinSlide uri={championSplashUrl(champion, skinNumber(item.id))} width={width} locked={!item.unlocked} />}
        initialNumToRender={1}
        windowSize={3}
        onMomentumScrollEnd={settle}
      />
      {page > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Previous skin" onPress={() => onPage(page - 1)} style={[styles.arrow, styles.left]}>
          <Text style={styles.chevron}>‹</Text>
        </Pressable>
      ) : null}
      {page < skins.length - 1 ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Next skin" onPress={() => onPage(page + 1)} style={[styles.arrow, styles.right]}>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  arrow: { position: "absolute", top: "32%", width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center" },
  left: { left: 8 },
  right: { right: 8 },
  chevron: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 22, color: colors.text },
});
