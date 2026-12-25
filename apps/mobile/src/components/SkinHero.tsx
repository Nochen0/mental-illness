import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { chromaChoices } from "../champions/chromas";
import { championSplashUrl, type Champion } from "../champions/ddragon";
import { skinIndexOf, skinNumber } from "../champions/skins";
import type { Focus } from "../champSelect/derive";
import { useChampSelectBackdrop } from "../hooks/useChampSelectBackdrop";
import { useSkinChoice } from "../hooks/useSkinChoice";
import { useSkins } from "../hooks/useSkins";
import { colors, fonts } from "../theme/tokens";
import { ChromaPicker } from "./ChromaPicker";
import { SkinDeck } from "./SkinDeck";
import { SkinPager } from "./SkinPager";

type Props = { championId: number; champion: Champion | undefined; focusKind: Focus["kind"]; actingChampionId: number | null };

const SHADE = ["rgba(9,9,10,0)", "rgba(9,9,10,0.95)"] as const;

// My champion's splash, which doubles as the skin picker: swipe to a skin I own to choose it. Skins I don't own can
// be looked at, greyed, and leave the choice as it was.
export function SkinHero({ championId, champion, focusKind, actingChampionId }: Props) {
  const { skins, loading } = useSkins(championId);
  const { skinId, choose, error } = useSkinChoice();
  const [width, setWidth] = useState(0);
  const card = useRef<ComponentRef<typeof View>>(null);
  const chosenPage = skinIndexOf(skins, skinId);
  const [page, setPage] = useState(chosenPage);
  // set during render, so the pager never mounts on a stale page
  const [followed, setFollowed] = useState(chosenPage);
  if (followed !== chosenPage) {
    setFollowed(chosenPage);
    setPage(chosenPage);
  }
  // no art until the client's skin is known, so the base splash doesn't flash first
  const ready = !loading && (skins.length === 0 || Math.floor(skinId / 1000) === championId);

  // The top splash follows whoever is still picking, and shows my own skin once nobody is (the preparation phase).
  // a chroma has no splash of its own, so its skin's is used
  const chosen = skins[chosenPage];
  const backdropId = actingChampionId ?? (focusKind === "other" && ready ? championId : null);
  useChampSelectBackdrop(focusKind, null, backdropId, actingChampionId === null && chosen ? skinNumber(chosen.id) : 0);

  const skin = ready ? skins[page] : undefined;
  const chromas = skin ? chromaChoices(skin) : [];
  // stable, so the deck's cards can skip rendering
  const show = useCallback(
    (next: number) => {
      setPage(next);
      const target = skins[next];
      if (target?.unlocked && next !== chosenPage) choose(target.id);
    },
    [skins, chosenPage, choose],
  );
  const subtitle = !ready ? null : skin && skinNumber(skin.id) !== 0 ? skin.name : champion?.title;

  return (
    <>
      <View ref={card} style={[styles.card, (!ready || skins.length > 1) && styles.tall]} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2)}>
        {!ready ? null : champion && skins.length > 1 && width > 0 ? (
          <SkinPager champion={champion} skins={skins} page={page} width={width} onPage={show} />
        ) : champion ? (
          <Image source={{ uri: championSplashUrl(champion) }} style={styles.fill} contentFit="cover" contentPosition="top" transition={300} />
        ) : null}
        <LinearGradient colors={SHADE} locations={[0.35, 1]} style={styles.fill} pointerEvents="none" />
        <View style={styles.foot} pointerEvents="none">
          <Text style={styles.name} numberOfLines={1}>{champion?.name ?? `Champion #${championId}`}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
          {ready && skins.length > 1 ? (
            <View style={styles.status}>
              <Text style={[styles.meta, error ? styles.error : skin && !skin.unlocked ? styles.locked : null]} numberOfLines={1}>
                {error ?? (skin && !skin.unlocked ? "NOT OWNED" : "")}
              </Text>
              <Text style={styles.meta}>{page + 1} / {skins.length}</Text>
            </View>
          ) : null}
        </View>
        {skin && chromas.length > 0 ? <ChromaPicker key={skin.id} under={card} championId={championId} choices={chromas} skinId={skinId} onChoose={choose} /> : null}
      </View>
      {ready && champion && skins.length > 1 ? <SkinDeck champion={champion} skins={skins} page={page} chosenPage={chosenPage} onPage={show} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { height: 96, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, overflow: "hidden", justifyContent: "flex-end" },
  tall: { height: 230 },
  fill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  foot: { padding: 14 },
  name: { fontFamily: fonts.black, fontSize: 28, color: colors.text, letterSpacing: -0.4, textShadowColor: "rgba(0,0,0,0.7)", textShadowRadius: 8 },
  subtitle: { fontFamily: fonts.medium, fontSize: 13, color: colors.text, textShadowColor: "#000", textShadowRadius: 8 },
  status: { flexDirection: "row", justifyContent: "space-between", gap: 10, marginTop: 6 },
  meta: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.dim },
  locked: { color: colors.text },
  error: { flex: 1, color: colors.errorText },
});
