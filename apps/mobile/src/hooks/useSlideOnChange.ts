import { useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Animated, Easing, type LayoutChangeEvent, type View } from "react-native";
import { reduceMotion } from "../theme/reduceMotion";

const DURATION = 380;

// Slides a view from its old spot to its new one when `key` changes; other layout changes stay instant.
export function useSlideOnChange(key: unknown) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [offset] = useState(() => new Animated.Value(0));
  const top = useRef<number | null>(null);
  const lastKey = useRef(key);

  // relies on layout effects running before onLayout, so `top` still holds the old spot
  useLayoutEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    const from = top.current;
    if (from === null || reduceMotion()) return;
    ref.current?.measure((_x, y) => {
      offset.setValue(from - y);
      Animated.timing(offset, { toValue: 0, duration: DURATION, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
    });
  }, [key, offset]);

  const onLayout = (e: LayoutChangeEvent) => {
    top.current = e.nativeEvent.layout.y;
  };
  return { ref, onLayout, style: { transform: [{ translateY: offset }] } };
}
