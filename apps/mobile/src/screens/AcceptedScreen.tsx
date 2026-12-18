import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { AppText } from "../components/AppText";
import { colors } from "../theme/tokens";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LENGTH = 60;

export function AcceptedScreen() {
  const draw = useRef(new Animated.Value(LENGTH)).current;
  useEffect(() => {
    Animated.timing(draw, { toValue: 0, duration: 600, delay: 200, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [draw]);
  return (
    <View style={styles.root}>
      <View style={styles.circle}>
        <Svg width={60} height={60} viewBox="0 0 60 60">
          <AnimatedPath d="M12 31l12 12 24-26" stroke={colors.accent} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={LENGTH} strokeDashoffset={draw} />
        </Svg>
      </View>
      <AppText variant="title">You're in</AppText>
      <AppText variant="dim">Waiting for the other players</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  circle: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: colors.accent, alignItems: "center", justifyContent: "center", marginBottom: 10 },
});
