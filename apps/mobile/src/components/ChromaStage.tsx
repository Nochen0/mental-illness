import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { RIFT_GROUND_URL } from "../champions/chromas";
import type { ChromaPreview } from "../hooks/useChromaPreviews";
import { colors, fonts, radius } from "../theme/tokens";

type Props = { preview: ChromaPreview; label: string; onRetry: () => void };

// The model standing on Summoner's Rift.
export function ChromaStage({ preview, label, onRetry }: Props) {
  return (
    <View style={styles.stage}>
      <Image source={{ uri: RIFT_GROUND_URL }} style={styles.fill} contentFit="cover" />
      {/* a soft shadow, so the model doesn't float on the art */}
      <Svg style={styles.shadow} width="50%" height="9%" viewBox="0 0 100 20" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="shadow">
            <Stop offset="0" stopColor="#000" stopOpacity={0.65} />
            <Stop offset="1" stopColor="#000" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={50} cy={10} rx={50} ry={10} fill="url(#shadow)" />
      </Svg>
      {/* one image for all chromas, so switching cross-fades */}
      <Image source={preview.status === "ready" ? { uri: preview.uri } : null} style={styles.model} contentFit="contain" contentPosition="bottom" transition={250} accessibilityLabel={label} />
      {preview.status === "failed" ? (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryText}>Couldn't load. Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { height: 250, borderRadius: radius.r, overflow: "hidden", backgroundColor: colors.panel2, alignItems: "center", justifyContent: "center" },
  fill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  shadow: { position: "absolute", bottom: "3%" },
  model: { position: "absolute", left: 0, right: 0, bottom: "4%", height: "92%" },
  retry: { height: 34, justifyContent: "center", paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: "rgba(0,0,0,0.75)" },
  retryText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
});
