import { Animated } from "react-native";

type Options = { delay?: number };

// An ease-out that keeps up with 120 Hz screens: React Native samples native `Animated.timing` at 60 FPS, but computes springs from each frame's time.
export function glide(value: Animated.Value, toValue: number, duration: number, { delay }: Options = {}) {
  // critically damped, so it settles in about `duration` without bouncing
  const frequency = 6600 / duration;
  return Animated.spring(value, { toValue, delay, stiffness: frequency ** 2, damping: 2 * frequency, mass: 1, overshootClamping: true, restDisplacementThreshold: 0.005, restSpeedThreshold: 0.05, useNativeDriver: true });
}
