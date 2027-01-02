import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import type { Session } from "../connection/session";
import { useLocalPrefs } from "../settings/localPrefs";
import { acceptFromPush } from "./accept";
import { keepPushRegistered, type PushWanted } from "./register";

// Android freezes channel settings once created; changing them needs a new id. The PC sends to these ids.
const MATCH_FOUND = "match-found";
const MATCH_STARTED = "match-started";
// replaced by MATCH_STARTED, which vibrates
const OLD_MATCH_STARTED = "game-loaded";
const ACCEPT = "accept";
// an older tap is a notification left over from an earlier match
const STALE_MS = 60_000;

const wanted = (): PushWanted => {
  const { matchFoundAlerts, gameLoadedAlerts } = useLocalPrefs.getState();
  return { matchFound: matchFoundAlerts, gameStarted: gameLoadedAlerts };
};

export async function startPushAlerts(session: Session): Promise<() => void> {
  await Notifications.setNotificationChannelAsync(MATCH_FOUND, {
    name: "Match found",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400, 200, 400],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.deleteNotificationChannelAsync(OLD_MATCH_STARTED);
  await Notifications.setNotificationChannelAsync(MATCH_STARTED, {
    name: "Match started",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 350],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  // the category shares the channel's id, which is what the PC sends
  await Notifications.setNotificationCategoryAsync(MATCH_FOUND, [
    { identifier: ACCEPT, buttonTitle: "Accept", options: { opensAppToForeground: true } },
  ]);

  // Only asked while the app is open, where the screens already show what the push says.
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const background = AppState.currentState !== "active";
      return { shouldShowBanner: background, shouldShowList: background, shouldPlaySound: background, shouldSetBadge: false };
    },
  });

  let handled: string | null = null;
  const respond = (response: Notifications.NotificationResponse) => {
    const { actionIdentifier, notification } = response;
    const id = notification.request.identifier;
    if (actionIdentifier !== ACCEPT || id === handled) return;
    handled = id;
    Notifications.clearLastNotificationResponse();
    const deviceId = notification.request.content.data?.deviceId;
    if (typeof deviceId === "string" && Date.now() - notification.date < STALE_MS) void acceptFromPush(session, deviceId);
  };
  const responses = Notifications.addNotificationResponseReceivedListener(respond);
  // the tap that launched the app happened before the listener existed
  const launch = Notifications.getLastNotificationResponse();
  if (launch) respond(launch);

  let askedPermission = false;
  const askPermission = () => {
    const { matchFound, gameStarted } = wanted();
    if (askedPermission || !(matchFound || gameStarted) || session.getSnapshot().status.kind !== "connected") return;
    askedPermission = true;
    void Notifications.requestPermissionsAsync();
  };
  const offPermission = session.subscribe(askPermission);
  askPermission();

  const stopRegistering = keepPushRegistered(session, {
    token: async () => {
      try {
        return (await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data;
      } catch (err) {
        console.warn("no push token", err);
        throw err;
      }
    },
    wanted,
    onWantedChange: (listener) => useLocalPrefs.subscribe(listener),
  });

  // once the app is open, anything still in the shade is old news
  const clear = () => void Notifications.dismissAllNotificationsAsync();
  const foreground = AppState.addEventListener("change", (state) => state === "active" && clear());
  clear();

  return () => {
    stopRegistering();
    offPermission();
    responses.remove();
    foreground.remove();
  };
}
