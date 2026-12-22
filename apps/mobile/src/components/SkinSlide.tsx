import { Image } from "expo-image";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { LockedArt } from "./LockedArt";

type Props = { uri: string; width: number; locked: boolean };

export const SkinSlide = memo(function SkinSlide({ uri, width, locked }: Props) {
  return (
    <View style={[styles.slide, { width }]}>
      <Image source={{ uri }} style={styles.art} contentFit="cover" contentPosition="top" transition={200} />
      {locked ? <LockedArt /> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  slide: { height: "100%", overflow: "hidden" },
  art: { width: "100%", height: "100%" },
});
