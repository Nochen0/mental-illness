import { join } from "node:path";
import { playRankedDraft } from "./scenario";
import { MockLcu } from "./server";

// bun mock/run.ts [lockfile-path]: serve a mock League client and play one scripted ranked draft
const lockfile = Bun.argv[2] ?? join(process.cwd(), ".mock-lockfile");

const mock = new MockLcu();
await mock.start();
await mock.writeLockfile(lockfile);
console.log(`mock LCU on 127.0.0.1:${mock.port}`);
console.log(`lockfile written to ${lockfile}`);
console.log("playing a ranked draft (the local player auto-acts if the agent does not)...");

await playRankedDraft(mock, { stepMs: 800, localTimeoutMs: 15000, autoLocal: true });
console.log("draft finished; still serving, Ctrl+C to quit");
await new Promise(() => {});
