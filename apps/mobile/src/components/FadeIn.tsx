import { useEffect, useState, type ReactNode } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { glide } from "../theme/glide";
import { reduceMotion } from "../theme/reduceMotion";

type Props = { animate: boolean; style?: StyleProp<ViewStyle>; children: ReactNode };

// Plays once on mount; give it a new key to play it again.
export function FadeIn({ animate, style, children }: Props) {
  const [opacity] = useState(() => new Animated.Value(animate && !reduceMotion() ? 0 : 1));
  useEffect(() => {
    const fade = glide(opacity, 1, 260, { delay: 120 });
    fade.start();
    return () => fade.stop();
  }, [opacity]);
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}
