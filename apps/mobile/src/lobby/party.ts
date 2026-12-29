import type { Friend, Lobby, LobbyInvitee, LobbyMember } from "@mental-illness/protocol";

// a max of 0 means the client did not say
export const isFull = (lobby: Lobby): boolean => lobby.maxMembers > 0 && lobby.members.length >= lobby.maxMembers;
export const canInviteNow = (lobby: Lobby): boolean => lobby.canInvite && !isFull(lobby);

export const waitingFirst = (invited: readonly LobbyInvitee[]): LobbyInvitee[] => [...invited.filter((i) => i.state === "pending"), ...invited.filter((i) => i.state !== "pending")];

export type MemberActions = { kick: boolean; promote: boolean; toggleInvites: boolean };

// null when there is nothing I may do to them
export function memberActions(lobby: Lobby, member: LobbyMember): MemberActions | null {
  if (member.isLocal || member.puuid === "") return null;
  const actions = { kick: lobby.canKick, promote: lobby.isLeader, toggleInvites: lobby.canToggleInvites };
  return actions.kick || actions.promote || actions.toggleInvites ? actions : null;
}

const AVAILABILITY = ["chat", "away", "dnd"];
const AVAILABILITY_TEXT: Record<string, string> = { chat: "Online", away: "Away", dnd: "Busy", mobile: "On mobile" };
const GAME_TEXT: Record<string, string> = { inQueue: "In queue", championSelect: "In champ select", inGame: "In game", spectating: "Spectating" };
export const isOffline = (friend: Friend): boolean => friend.availability === "offline";
export const friendStatus = (friend: Friend): string => isOffline(friend) ? "Offline" : GAME_TEXT[friend.gameStatus ?? ""] ?? AVAILABILITY_TEXT[friend.availability] ?? "Online elsewhere";

export type FriendTone = "online" | "playing" | "away" | "offline";
export function friendTone(friend: Friend): FriendTone {
  if (isOffline(friend)) return "offline";
  if (friend.gameStatus === "championSelect" || friend.gameStatus === "inGame") return "playing";
  return friend.availability === "chat" ? "online" : "away";
}

const availabilityOrder = (friend: Friend): number => {
  if (isOffline(friend)) return AVAILABILITY.length + 1;
  const at = AVAILABILITY.indexOf(friend.availability);
  return at === -1 ? AVAILABILITY.length : at;
};

export const sortFriends = (friends: readonly Friend[]): Friend[] =>
  [...friends].sort((a, b) => availabilityOrder(a) - availabilityOrder(b) || a.name.localeCompare(b.name));

export type FriendPlace = "joined" | "pending" | "declined" | null;
export function friendPlace(lobby: Lobby, puuid: string): FriendPlace {
  if (lobby.members.some((m) => m.puuid === puuid)) return "joined";
  return lobby.invited.find((i) => i.puuid === puuid)?.state ?? null;
}
