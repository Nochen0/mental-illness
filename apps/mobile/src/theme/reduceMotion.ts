import { AccessibilityInfo } from "react-native";

// kept here because the system only answers asynchronously, too late for an animation that starts on mount
let reduced = false;
void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
  reduced = value;
});
AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
  reduced = value;
});

export const reduceMotion = (): boolean => reduced;
