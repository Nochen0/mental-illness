import type { MockLcu } from "./server";

export type ScenarioOptions = {
  stepMs?: number;
  // how long to wait for the agent (the local player) before giving up
  localTimeoutMs?: number;
  // true: when the local player runs out of time the action expires, like the real timer; false: throw
  autoLocal?: boolean;
};

const PICK_ROUNDS = 6;

// lobby -> queue -> ready check -> ranked draft (simultaneous bans, reveal, picks in turns) -> game start
export async function playRankedDraft(mock: MockLcu, opts: ScenarioOptions = {}): Promise<void> {
  const wait = () => Bun.sleep(opts.stepMs ?? 50);
  const timeout = opts.localTimeoutMs ?? 5000;
  const local = async (what: string, done: () => boolean, expire: () => void) => {
    if (await mock.waitFor(done, timeout)) return;
    if (!opts.autoLocal) throw new Error(`timed out waiting for the local player: ${what}`);
    expire();
  };

  mock.enterLobby();
  await wait();
  mock.startSearch();
  await wait();
  mock.foundMatch();
  for (let i = 0; i < 2; i++) {
    await wait();
    mock.tickReadyCheck();
  }
  await local("accept", () => mock.readyCheck?.playerResponse === "Accepted", () => mock.expireAccept());
  mock.botsAccept();
  await wait();

  mock.startChampSelect();
  mock.openSwaps("position");
  await wait();
  mock.beginBanPick();
  await wait();
  mock.botBans();
  await local("ban", () => mock.localAction("ban")?.completed === true, () => mock.expireLocal("ban"));
  mock.finishBans();
  await wait();
  mock.endReveal();

  for (let round = 0; round < PICK_ROUNDS; round++) {
    await wait();
    mock.startPickRound(round);
    await wait();
    mock.botPicks(round);
    await local(`pick round ${round}`, () => mock.pickRoundDone(round), () => mock.expireLocal("pick"));
  }

  await wait();
  mock.toFinalization();
  await wait();
  mock.startGame();
}
