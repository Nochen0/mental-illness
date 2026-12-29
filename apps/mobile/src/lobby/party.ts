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
export const friendStatus = (friend: Friend): string => AVAILABILITY_TEXT[friend.availability] ?? "Online elsewhere";

const availabilityOrder = (friend: Friend): number => {
  const at = AVAILABILITY.indexOf(friend.availability);
  return at === -1 ? AVAILABILITY.length : at;
};

// offline friends can't be invited, so they are left out
export const invitableFriends = (friends: readonly Friend[]): Friend[] =>
  friends.filter((f) => f.availability !== "offline").sort((a, b) => availabilityOrder(a) - availabilityOrder(b) || a.name.localeCompare(b.name));

export type FriendPlace = "joined" | "pending" | "declined" | null;
export function friendPlace(lobby: Lobby, puuid: string): FriendPlace {
  if (lobby.members.some((m) => m.puuid === puuid)) return "joined";
  return lobby.invited.find((i) => i.puuid === puuid)?.state ?? null;
}
