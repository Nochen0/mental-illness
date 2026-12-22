import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import { startKeepAlive, stopKeepAlive } from "../../modules/keep-alive";
import type { Session, SessionSnapshot } from "../connection/session";
import { useLocalPrefs } from "../settings/localPrefs";

// Android freezes channel settings once created; changing them needs a new id.
const CHANNEL = "match-found";
const NOTIFICATION = "match-found";
const LOADED = "game-loaded";
const ACCEPT = "accept";

const awaitingAnswer = (s: SessionSnapshot): boolean => {
  const response = s.state.readyCheck?.playerResponse;
  return s.state.phase === "ReadyCheck" && response !== "accepted" && response !== "declined";
};

// champ select counts: a dodge goes straight back to the queue
const canFindMatch = ({ status, state }: SessionSnapshot): boolean =>
  status.kind === "connected" && ["Lobby", "Matchmaking", "ReadyCheck", "ChampSelect"].includes(state.phase);

// InProgress counts until the match runs: stopping there for a moment could not be undone from the background
const canStartMatch = (s: SessionSnapshot): boolean =>
  canFindMatch(s) ||
  (s.status.kind === "connected" && (s.state.phase === "GameStart" || (s.state.phase === "InProgress" && s.state.game !== "running")));

export async function startMatchFoundAlerts(session: Session): Promise<() => void> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Match found",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400, 200, 400],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(LOADED, {
    name: "Match started",
    importance: Notifications.AndroidImportance.HIGH,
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
  let keptAlive = false;
  let wasLoading = false;
  let announced = false;
  const sync = () => {
    const snapshot = session.getSnapshot();
    const { matchFoundAlerts: enabled, gameLoadedAlerts } = useLocalPrefs.getState();
    if ((enabled || gameLoadedAlerts) && !askedPermission && snapshot.status.kind === "connected") {
      askedPermission = true;
      void Notifications.requestPermissionsAsync();
    }
    const keep = (enabled && canFindMatch(snapshot)) || (gameLoadedAlerts && canStartMatch(snapshot));
    if (keep !== keptAlive) {
      if (keep) keptAlive = startKeepAlive("Background connection", "Connected to your PC", "You will be notified when a match is found or starts.");
      else {
        stopKeepAlive();
        keptAlive = false;
      }
    }
    // only a loading screen seen to end is announced, not a match that was already running
    const { game, phase } = snapshot.state;
    if (gameLoadedAlerts && wasLoading && game === "running") {
      announced = true;
      void Notifications.scheduleNotificationAsync({
        identifier: LOADED,
        content: { title: "Match started", body: "Your match has started." },
        trigger: { channelId: LOADED },
      });
    } else if (announced && (!gameLoadedAlerts || phase !== "InProgress")) {
      announced = false;
      void Notifications.dismissNotificationAsync(LOADED);
    }
    wasLoading = game === "loading";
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
    stopKeepAlive();
    void Notifications.dismissNotificationAsync(NOTIFICATION);
    void Notifications.dismissNotificationAsync(LOADED);
  };
}
