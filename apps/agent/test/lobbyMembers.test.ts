import { afterEach, describe, expect, test } from "bun:test";
import { startAgentHarness } from "./agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
afterEach(() => h.close());

const inLobby = async (members = 1) => {
  h = await startAgentHarness();
  const { phone } = await h.pairedPhone();
  h.mock.enterLobby({}, members);
  await phone.until(() => phone.state.phase === "Lobby" && phone.state.lobby !== null);
  return phone;
};
const writes = () => h.mock.writes.map((w) => `${w.method} ${w.path}`);

describe("inviting friends", () => {
  test("the friend list leaves out the summoner id", async () => {
    const phone = await inLobby();
    h.mock.addFriend("pal");
    h.mock.friends.push({ junk: true });
    expect(await phone.command({ name: "listFriends" })).toMatchObject({ ok: true, data: { kind: "friends", friends: [{ puuid: "pal", name: "pal", iconId: 29, availability: "chat" }] } });
    expect(JSON.stringify(await phone.command({ name: "listFriends" }))).not.toContain("summonerId");
  });

  test("the friend list says what a friend is doing in the game", async () => {
    const phone = await inLobby();
    h.mock.addFriend("picking", { availability: "dnd", lol: { gameStatus: "championSelect" } });
    h.mock.addFriend("idle", { lol: {} });
    h.mock.addFriend("silent");
    expect(await phone.command({ name: "listFriends" })).toMatchObject({ data: { friends: [{ gameStatus: "championSelect" }, { gameStatus: null }, { gameStatus: null }] } });
  });

  test("invite, decline, invite again, join", async () => {
    const phone = await inLobby();
    h.mock.addFriend("pal");
    const state = () => phone.state.lobby?.invited[0]?.state;
    expect(await phone.command({ name: "inviteFriend", puuid: "pal" })).toMatchObject({ ok: true });
    expect(h.mock.writes[0]?.body).toEqual([{ toSummonerId: 1000, toPuuid: "pal" }]);
    await phone.until(() => state() === "pending");
    await phone.until(() => phone.state.lobby?.invited[0]?.iconId === 588);
    expect(await phone.command({ name: "inviteFriend", puuid: "pal" })).toMatchObject({ ok: false, error: "cannotInvite" });
    h.mock.friendAnswers("pal", "decline");
    await phone.until(() => state() === "declined");
    expect(await phone.command({ name: "inviteFriend", puuid: "pal" })).toMatchObject({ ok: true });
    h.mock.friendAnswers("pal", "accept");
    await phone.until(() => phone.state.lobby?.members.length === 2);
    expect(phone.state.lobby?.invited).toEqual([]);
    expect(await phone.command({ name: "inviteFriend", puuid: "pal" })).toMatchObject({ ok: false, error: "cannotInvite" });
    expect(h.mock.writes).toHaveLength(2);
  });

  test("refused for strangers, offline friends, a full lobby, no permission, and while queueing", async () => {
    const phone = await inLobby();
    h.mock.addFriend("pal");
    h.mock.addFriend("away", { availability: "offline" });
    const refusal = async (puuid: string) => (await phone.command({ name: "inviteFriend", puuid })).error;
    expect(await refusal("stranger")).toBe("friendUnavailable");
    expect(await refusal("away")).toBe("friendUnavailable");
    h.mock.updateLobby((l) => (l.gameConfig.maxLobbySize = 1));
    expect(await refusal("pal")).toBe("cannotInvite");
    h.mock.updateLobby((l) => {
      l.gameConfig.maxLobbySize = 5;
      l.localMember.allowedInviteOthers = false;
    });
    expect(await refusal("pal")).toBe("cannotInvite");
    h.mock.updateLobby((l) => (l.localMember.allowedInviteOthers = true));
    h.mock.startSearch();
    expect(await refusal("pal")).toBe("notInLobby");
    expect(h.mock.writes).toHaveLength(0);
  });
});

describe("managing members", () => {
  test("kicking removes the member, who can be invited again", async () => {
    const phone = await inLobby(2);
    h.mock.addFriend("puuid-1");
    expect(await phone.command({ name: "kickMember", puuid: "puuid-1" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.lobby?.members.length === 1);
    expect(phone.state.lobby?.invited).toEqual([]);
    expect(writes()).toEqual(["POST /lol-lobby/v3/lobby/members/puuid-1/kick"]);
    expect(await phone.command({ name: "inviteFriend", puuid: "puuid-1" })).toMatchObject({ ok: true });
  });

  test("promoting hands over the lead, after which neither is allowed", async () => {
    const phone = await inLobby(3);
    expect(await phone.command({ name: "promoteMember", puuid: "puuid-1" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.lobby?.isLeader === false);
    expect(phone.state.lobby).toMatchObject({ canKick: false, members: [{ isLeader: false }, { isLeader: true }, { isLeader: false }] });
    expect(await phone.command({ name: "promoteMember", puuid: "puuid-2" })).toMatchObject({ ok: false, error: "notAllowed" });
    expect(await phone.command({ name: "kickMember", puuid: "puuid-2" })).toMatchObject({ ok: false, error: "notAllowed" });
    expect(writes()).toEqual(["POST /lol-lobby/v3/lobby/members/puuid-1/promote"]);
  });

  test("inviting can be turned off and on for a member", async () => {
    const phone = await inLobby(2);
    const set = (canInvite: boolean) => phone.command({ name: "setMemberCanInvite", puuid: "puuid-1", canInvite });
    const canInvite = () => phone.state.lobby?.members[1]?.canInvite;
    expect(canInvite()).toBe(true);
    expect(await set(false)).toMatchObject({ ok: true });
    await phone.until(() => canInvite() === false);
    expect(await set(false)).toMatchObject({ ok: true });
    expect(await set(true)).toMatchObject({ ok: true });
    await phone.until(() => canInvite() === true);
    expect(writes()).toEqual(["revoke-invite", "grant-invite"].map((op) => `POST /lol-lobby/v3/lobby/members/puuid-1/${op}`));
    h.mock.updateLobby((l) => (l.localMember.allowedToggleInvite = false));
    expect(await set(false)).toMatchObject({ ok: false, error: "notAllowed" });
  });

  test("refused for myself, someone who is gone, and while queueing", async () => {
    const phone = await inLobby(2);
    for (const name of ["kickMember", "promoteMember"] as const) {
      expect(await phone.command({ name, puuid: "puuid-0" })).toMatchObject({ ok: false, error: "memberUnavailable" });
      expect(await phone.command({ name, puuid: "gone" })).toMatchObject({ ok: false, error: "memberUnavailable" });
    }
    h.mock.startSearch();
    expect(await phone.command({ name: "kickMember", puuid: "puuid-1" })).toMatchObject({ ok: false, error: "notInLobby" });
    expect(h.mock.writes).toHaveLength(0);
  });
});
