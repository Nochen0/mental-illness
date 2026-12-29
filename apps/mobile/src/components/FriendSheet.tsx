import { FlatList, StyleSheet } from "react-native";
import { useFriends } from "../hooks/useFriends";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { friendPlace, isFull } from "../lobby/party";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { FriendRow } from "./FriendRow";
import { Sheet } from "./Sheet";

export function FriendSheet({ onClose }: { onClose: () => void }) {
  const lobby = useSessionSelector((s) => s.state.lobby);
  const { state, retry } = useFriends();
  if (!lobby) return null;
  const blocked = isFull(lobby) ? "Lobby full" : lobby.canInvite ? null : "Can't invite";
  return (
    <Sheet visible onClose={onClose} style={styles.sheet}>
      <AppText variant="heading">Invite friends</AppText>
      {state.kind === "loading" ? <AppText variant="dim" style={styles.note}>Loading friends…</AppText> : null}
      {state.kind === "failed" ? (
        <>
          <AppText variant="dim" style={styles.error}>Couldn't load your friends</AppText>
          <Button label="Try again" variant="ghost" onPress={retry} />
        </>
      ) : null}
      {state.kind === "loaded" && state.friends.length === 0 ? <AppText variant="dim" style={styles.note}>Your friends list is empty</AppText> : null}
      {state.kind === "loaded" && state.friends.length > 0 ? (
        <FlatList
          style={styles.list}
          data={state.friends}
          keyExtractor={(friend) => friend.puuid}
          renderItem={({ item }) => <FriendRow friend={item} place={friendPlace(lobby, item.puuid)} blocked={blocked} />}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { maxHeight: "80%" },
  note: { paddingVertical: 20 },
  error: { color: colors.errorText },
  list: { flexGrow: 0 },
});
