import { useEffect } from "react";
import { Vibration } from "react-native";
import type { Focus } from "../champSelect/derive";
import { useTurnFlash } from "../champSelect/turnFlashStore";
import { useLocalPrefs } from "../settings/localPrefs";

const THUMP_MS = 350;
const FLASH_FROM_MS = 10_000;

// A buzz as my ban or pick opens, and the flash for its last seconds until I lock in.
export function useTurnAlerts(focus: Focus, msLeft: number) {
  const turnId = focus.kind === "myBan" || focus.kind === "myPick" ? focus.action.actionId : null;

  useEffect(() => {
    if (turnId === null) return;
    if (useLocalPrefs.getState().turnVibration) Vibration.vibrate(THUMP_MS);
    return () => useTurnFlash.setState({ on: false });
  }, [turnId]);

  useEffect(() => {
    // zero also means an untimed turn
    if (turnId === null || msLeft <= 0) return;
    if (msLeft > FLASH_FROM_MS) useTurnFlash.setState({ on: false });
    const id = setTimeout(() => useTurnFlash.setState({ on: true }), Math.max(0, msLeft - FLASH_FROM_MS));
    return () => clearTimeout(id);
  }, [turnId, msLeft]);
}
