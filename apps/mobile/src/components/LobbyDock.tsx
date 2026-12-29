import { useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View } from "react-native";
import type { Lobby } from "@mental-illness/protocol";
import { lobbyTitle } from "../champSelect/derive";
import { useCreateLobby } from "../hooks/useCreateLobby";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { ModeExpansion } from "./ModeExpansion";
import { ModeRow } from "./ModeRow";
import type { Anchor } from "./SpellMenu";

type Props = { lobby: Lobby; startLabel: string; startDisabled: boolean; modeDisabled: boolean; onStart: () => void };

export function LobbyDock({ lobby, startLabel, startDisabled, modeDisabled, onStart }: Props) {
  const { create, pending, error } = useCreateLobby();
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const dock = useRef<ComponentRef<typeof View>>(null);
  const label = pending ? "Switching…" : lobbyTitle(lobby);
  return (
    <View style={styles.root}>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      <View ref={dock} collapsable={false} style={styles.dock}>
        <ModeRow label={label} expanded={false} disabled={modeDisabled || pending} onPress={() => dock.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }))} />
        <Button label={startLabel} disabled={startDisabled || pending} onPress={onStart} />
      </View>
      {anchor ? (
        <ModeExpansion anchor={anchor} label={label} current={lobby.queueId} startLabel={startLabel} onChoose={(queueId) => void create(queueId)} onClose={() => setAnchor(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: "stretch", gap: 10 },
  dock: { padding: 6, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.tile },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
