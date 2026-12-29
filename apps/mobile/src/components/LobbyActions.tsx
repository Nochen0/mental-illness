import { StyleSheet } from "react-native";
import type { Lobby } from "@mental-illness/protocol";
import { RANK_GAP_MESSAGE, startBlocker, type RoleIssues as Issues } from "../champSelect/derive";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { LobbyDock } from "./LobbyDock";
import { RoleIssues } from "./RoleIssues";

type Props = { lobby: Lobby; issues: Issues; leaving: boolean; leaveError: string | null };

export function LobbyActions({ lobby, issues, leaving, leaveError }: Props) {
  const { run, pending, error } = useQueueCommand("startQueue");
  const blocker = startBlocker(lobby);
  const rolesBlock = issues.summary !== null;
  // the role summary says more than the client's generic "can't start"
  const hint = rolesBlock && lobby.isLeader && !lobby.rankGapTooLarge ? null : blocker;
  const label = pending ? "Starting…" : lobby.isCustom ? "Start game" : "Find match";
  const startDisabled = blocker !== null || rolesBlock || pending || leaving;
  return (
    <>
      {leaveError ? <AppText variant="dim" style={styles.error}>{leaveError}</AppText> : null}
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      {issues.summary ? <RoleIssues issues={issues} summary={issues.summary} /> : null}
      {hint ? <AppText variant="dim" style={[styles.hint, blocker === RANK_GAP_MESSAGE && styles.rankGap]}>{hint}</AppText> : null}
      <LobbyDock lobby={lobby} startLabel={label} startDisabled={startDisabled} modeDisabled={!lobby.isLeader || leaving || pending} onStart={() => void run()} />
    </>
  );
}

const styles = StyleSheet.create({
  hint: { textAlign: "center", fontSize: 13 },
  rankGap: { color: colors.accent },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
