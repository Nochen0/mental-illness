import { describe, expect, test } from "bun:test";
import type { Friend, Lobby, LobbyMember } from "@mental-illness/protocol";
import { canInviteNow, friendPlace, friendStatus, invitableFriends, memberActions, waitingFirst } from "../src/lobby/party";

const member = (puuid: string, over: Partial<LobbyMember> = {}): LobbyMember => ({ puuid, name: puuid, isLeader: false, ready: true, isLocal: false, positions: null, canInvite: true, ranks: null, ...over });
const lobby = (over: Partial<Lobby> = {}): Lobby => ({
  queueId: 440, gameMode: "CLASSIC", mapId: 11, isCustom: false, draft: true, members: [member("me", { isLocal: true, isLeader: true }), member("a")], maxMembers: 5, isLeader: true, canStart: true,
  positions: null, canInvite: true, canKick: true, canToggleInvites: true, invited: [], largeSkillGap: false, ...over,
});
const friend = (name: string, availability: string): Friend => ({ puuid: name, name, iconId: null, availability });

describe("inviting", () => {
  test("needs permission and room", () => {
    expect(canInviteNow(lobby())).toBe(true);
    expect(canInviteNow(lobby({ canInvite: false }))).toBe(false);
    expect(canInviteNow(lobby({ maxMembers: 2 }))).toBe(false);
    expect(canInviteNow(lobby({ maxMembers: 0 }))).toBe(true);
  });
  test("people still waiting come before those who declined", () => {
    const invited = (["declined", "pending", "declined", "pending"] as const).map((state, i) => ({ puuid: String(i), name: null, iconId: null, state }));
    expect(waitingFirst(invited).map((i) => i.puuid)).toEqual(["1", "3", "0", "2"]);
  });
  test("friends: offline ones are left out, available ones first, then by name", () => {
    const list = [friend("d", "dnd"), friend("off", "offline"), friend("m", "mobile"), friend("b", "chat"), friend("w", "away"), friend("a", "chat")];
    expect(invitableFriends(list).map((f) => f.name)).toEqual(["a", "b", "w", "d", "m"]);
    expect(friendStatus(friend("x", "somethingNew"))).toBe("Online elsewhere");
  });
  test("where a friend stands", () => {
    const l = lobby({ invited: [{ puuid: "b", name: null, iconId: null, state: "declined" }] });
    expect(["a", "b", "c"].map((id) => friendPlace(l, id))).toEqual(["joined", "declined", null]);
  });
});

describe("memberActions", () => {
  test("follows what the client allows", () => {
    expect(memberActions(lobby(), member("a"))).toEqual({ kick: true, promote: true, toggleInvites: true });
    expect(memberActions(lobby({ isLeader: false, canKick: false, canToggleInvites: false }), member("a"))).toBeNull();
  });
  test("nothing for myself or someone without an id", () => {
    expect(memberActions(lobby(), member("me", { isLocal: true }))).toBeNull();
    expect(memberActions(lobby(), member(""))).toBeNull();
  });
});
