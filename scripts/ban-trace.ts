// bun scripts/ban-trace.ts <path to lcu-*.jsonl from `agent --debug`>
// Prints every change of the ban actions in the champ select session frames, so what the real client does for a ban
// (hover, hover "nothing", lock in, skip) can be read without the rest of the frame.
import { readFileSync } from "node:fs";

const path = Bun.argv[2];
if (!path) {
  console.error("usage: bun scripts/ban-trace.ts <lcu-*.jsonl>");
  process.exit(1);
}

type Action = { id?: number; type?: string; championId?: number; completed?: boolean; isInProgress?: boolean; actorCellId?: number; isAllyAction?: boolean; pickTurn?: number };
const last = new Map<string, string>();

for (const line of readFileSync(path, "utf8").split("\n")) {
  if (!line) continue;
  let entry: { t?: string; kind?: string; frame?: unknown };
  try {
    entry = JSON.parse(line);
  } catch {
    continue;
  }
  if (entry.kind !== "frame" || !Array.isArray(entry.frame)) continue;
  const event = entry.frame[2] as { uri?: string; eventType?: string; data?: { actions?: Action[][] } } | undefined;
  if (event?.uri !== "/lol-champ-select/v1/session") continue;
  for (const a of (event.data?.actions ?? []).flat()) {
    if (a.type !== "ban") continue;
    const state = JSON.stringify({ championId: a.championId, completed: a.completed, isInProgress: a.isInProgress });
    const key = String(a.id);
    if (last.get(key) === state) continue;
    last.set(key, state);
    console.log(`${entry.t}  ${event.eventType}  ban action ${a.id} (cell ${a.actorCellId}, ally ${a.isAllyAction}) ->`, state);
  }
}
