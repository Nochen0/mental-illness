import { useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors } from "../theme/tokens";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const LENGTH = 60;

// A check mark that draws itself in once. The path is centred in its 60 by 60 box, so centring the box centres the tick.
export function AnimatedCheck({ size = 56 }: { size?: number }) {
  const draw = useRef(new Animated.Value(LENGTH)).current;
  useEffect(() => {
    Animated.timing(draw, { toValue: 0, duration: 500, delay: 100, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [draw]);
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <AnimatedPath d="M12 31l12 12 24-26" stroke={colors.accent} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={LENGTH} strokeDashoffset={draw} />
    </Svg>
  );
}
