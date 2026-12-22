import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect } from "react";
import { useLocalPrefs } from "./localPrefs";

const TAG = "keepScreenOn";

export function ScreenAwake() {
  const on = useLocalPrefs((s) => s.keepScreenOn);
  useEffect(() => {
    if (!on) return;
    void activateKeepAwakeAsync(TAG);
    return () => void deactivateKeepAwake(TAG);
  }, [on]);
  return null;
}
