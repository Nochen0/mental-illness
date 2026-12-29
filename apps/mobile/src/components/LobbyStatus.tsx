import type { Lobby } from "@mental-illness/protocol";
import { lobbyTitle } from "../champSelect/derive";
import { AppText } from "./AppText";

export function LobbyStatus({ lobby, leaving }: { lobby: Lobby; leaving: boolean }) {
  return (
    <>
      <AppText variant="label">{leaving ? "Leaving…" : "In the lobby"}</AppText>
      <AppText variant="title">{lobbyTitle(lobby)}</AppText>
    </>
  );
}
