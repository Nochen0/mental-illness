import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

export type NotificationPermission = "granted" | "askable" | "blocked" | "unknown";

const read = async (): Promise<NotificationPermission> => {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? "granted" : p.canAskAgain ? "askable" : "blocked";
};

// Re-read when the app comes back, since the user may have changed it in Android settings.
export function useNotificationPermission() {
  const [permission, setPermission] = useState<NotificationPermission>("unknown");
  useEffect(() => {
    const refresh = () => void read().then(setPermission).catch(() => {});
    refresh();
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => sub.remove();
  }, []);
  const request = async () => {
    await Notifications.requestPermissionsAsync().catch(() => {});
    setPermission(await read().catch(() => "unknown" as const));
  };
  return { permission, request };
}
