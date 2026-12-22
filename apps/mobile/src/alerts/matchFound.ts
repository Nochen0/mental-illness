import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import type { Session, SessionSnapshot } from "../connection/session";
import { useLocalPrefs } from "../settings/localPrefs";

// Android freezes channel settings once created; changing them needs a new id.
const CHANNEL = "match-found";
const NOTIFICATION = "match-found";
const ACCEPT = "accept";

const awaitingAnswer = (s: SessionSnapshot): boolean => {
  const response = s.state.readyCheck?.playerResponse;
  return s.state.phase === "ReadyCheck" && response !== "accepted" && response !== "declined";
};

export async function startMatchFoundAlerts(session: Session): Promise<() => void> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Match found",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400, 200, 400],
    sound: "default",
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationCategoryAsync(CHANNEL, [
    { identifier: ACCEPT, buttonTitle: "Accept", options: { opensAppToForeground: true } },
  ]);

  // In the foreground the ready check screen is already showing.
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const background = AppState.currentState !== "active";
      return { shouldShowBanner: background, shouldShowList: background, shouldPlaySound: background, shouldSetBadge: false };
    },
  });

  const response = Notifications.addNotificationResponseReceivedListener((r) => {
    if (r.actionIdentifier === ACCEPT) void session.command({ name: "accept" });
  });

  let askedPermission = false;
  let pending = false;
  const sync = () => {
    const snapshot = session.getSnapshot();
    const enabled = useLocalPrefs.getState().matchFoundAlerts;
    if (enabled && !askedPermission && snapshot.status.kind === "connected") {
      askedPermission = true;
      void Notifications.requestPermissionsAsync();
    }
    const next = enabled && awaitingAnswer(snapshot);
    if (next === pending) return;
    pending = next;
    if (next) {
      // the agent is answering for the player, so the alert informs instead of asking
      const auto = (snapshot.state.prefs?.values.autoAccept.mode ?? "off") !== "off";
      void Notifications.scheduleNotificationAsync({
        identifier: NOTIFICATION,
        content: auto
          ? { title: "Match found", body: "Auto-accepting on your PC." }
          : { title: "Match found", body: "Accept before the timer runs out.", categoryIdentifier: CHANNEL },
        trigger: { channelId: CHANNEL },
      });
    } else {
      void Notifications.dismissNotificationAsync(NOTIFICATION);
    }
  };

  sync();
  const unsubscribe = session.subscribe(sync);
  const unsubscribePrefs = useLocalPrefs.subscribe(sync);
  return () => {
    unsubscribe();
    unsubscribePrefs();
    response.remove();
    void Notifications.dismissNotificationAsync(NOTIFICATION);
  };
}
