import { afterEach, describe, expect, test } from "bun:test";
import { translateInvites } from "../src/lcu/translate";
import { startAgentHarness } from "./agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;

describe("translateInvites", () => {
  const raw = (over: object = {}) => ({ invitationId: "a", fromPuuid: "p", fromSummonerName: "", state: "Pending", timestamp: "5", canAcceptInvitation: true, gameConfig: { queueId: 440, gameMode: "CLASSIC", mapId: 11 }, ...over });
  test("keeps pending invites, newest first, and skips unreadable ones", () => {
    const list = translateInvites([raw(), raw({ invitationId: "b", timestamp: "9" }), raw({ invitationId: "c", state: "Declined" }), { junk: true }]);
    expect(list.map((i) => i.id)).toEqual(["b", "a"]);
    expect(list[1]).toEqual({ id: "a", from: null, queueId: 440, gameMode: "CLASSIC", mapId: 11, party: null, canAccept: true });
  });
  test("anything but a list means no invites", () => {
    expect(translateInvites(null)).toEqual([]);
    expect(translateInvites({ errorCode: "x" })).toEqual([]);
  });
});

describe("invites", () => {
  afterEach(() => h.close());
  const connect = async () => {
    h = await startAgentHarness();
    return (await h.pairedPhone()).phone;
  };

  test("reach the phone with the inviter's name, without the puuid", async () => {
    const phone = await connect();
    h.mock.receiveInvite();
    await phone.until(() => phone.state.invites[0]?.from === "Friend 1");
    expect(phone.state.invites).toEqual([{ id: "invite-1", from: "Friend 1", queueId: 440, gameMode: "CLASSIC", mapId: 11, party: null, canAccept: true }]);
  });

  test("carry how full the lobby is, and follow it", async () => {
    const phone = await connect();
    h.mock.setFriendParty("puuid-friend-1", 440, 1);
    h.mock.receiveInvite();
    await phone.until(() => phone.state.invites[0]?.party?.size === 1);
    expect(phone.state.invites[0]?.party).toEqual({ size: 1, max: 5 });
    h.mock.setFriendParty("puuid-friend-1", 440, 3);
    await phone.until(() => phone.state.invites[0]?.party?.size === 3);
    h.mock.setFriendParty("puuid-friend-1", 420, 1, 2);
    await phone.until(() => phone.state.invites[0]?.party === null);
  });

  test("a resync picks up an invite the events missed", async () => {
    const phone = await connect();
    h.mock.receiveInvite();
    await phone.until(() => phone.state.invites.length === 1);
    h.mock.invites = [];
    await h.agent.conn.resync();
    await phone.until(() => phone.state.invites.length === 0);
  });

  test("accepting joins the lobby, also from another one", async () => {
    const phone = await connect();
    h.mock.enterLobby({}, 2);
    h.mock.receiveInvite();
    await phone.until(() => phone.state.phase === "Lobby" && phone.state.invites.length === 1);
    expect(await phone.command({ name: "acceptInvite", inviteId: "invite-1" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.lobby?.queueId === 440 && !phone.state.lobby.isLeader && phone.state.invites.length === 0);
    expect(h.mock.writes.map((w) => `${w.method} ${w.path}`)).toEqual(["POST /lol-lobby/v2/received-invitations/invite-1/accept"]);
  });

  test("declining removes only that invite", async () => {
    const phone = await connect();
    h.mock.receiveInvite();
    h.mock.receiveInvite();
    await phone.until(() => phone.state.invites.length === 2);
    expect(await phone.command({ name: "declineInvite", inviteId: "invite-2" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.invites.length === 1);
    expect(phone.state.invites[0]?.id).toBe("invite-1");
    expect(phone.state.phase).toBe("None");
  });

  test("accepting is refused when the invite is gone, not allowed, or the player is queueing", async () => {
    const phone = await connect();
    const refused = { ok: false, error: "inviteUnavailable" };
    expect(await phone.command({ name: "acceptInvite", inviteId: "nope" })).toMatchObject(refused);
    h.mock.receiveInvite({ canAcceptInvitation: false });
    expect(await phone.command({ name: "acceptInvite", inviteId: "invite-1" })).toMatchObject(refused);
    h.mock.receiveInvite();
    h.mock.enterLobby();
    h.mock.startSearch();
    expect(await phone.command({ name: "acceptInvite", inviteId: "invite-2" })).toMatchObject(refused);
    expect(h.mock.writes).toHaveLength(0);
  });
});
