# lcu-probe

Read-only recorder for the League client's local API (LCU). Run it on Windows while you play a real champ select, then send back the output folder. The probe only sends GET requests and listens to events. It never accepts, picks, bans or changes anything.

## Run

```
bun tools/lcu-probe/probe.ts
```

Options: `--lockfile <path>`, `--out <dir>`, `--no-redact`, `--all-events`. If the lockfile isn't found it falls back to the `LeagueClientUx.exe` command line (PowerShell). Start it before or after the client; it waits quietly and reconnects.

## What to play

1. Start the probe, open the client.
2. Queue a real draft (or custom draft) and go through ready check, bans and picks.
3. Change summoner spells and swap a rune page during champ select.
   Change your ward too: the loadout write has not been recorded yet.
4. Repeat for another mode if you can (blind pick, ARAM, ranked flex).
5. Ctrl+C when the game loads.

## Output (`probe-output/<timestamp>/`)

| File | What |
|---|---|
| `events.jsonl` | WebSocket frames. The first 5 frames are kept whole (`frame-first`), to confirm the `[8,"OnJsonApiEvent",...]` format. Then events for gameflow, matchmaking, champ-select, lobby and perks. |
| `rest.jsonl` | GET snapshots on start, on entering ReadyCheck and ChampSelect, and when the in-progress action changes. Each has the status and the body. |
| `openapi.json`, `help.json` | The client's own API docs. |
| `summary.json` | Phases seen with timestamps, event counts per URI, last REST status per path, notes. |

## Privacy

Secrets are always removed, even with `--no-redact`: the lockfile password, JWTs, and any field whose name contains `jwt`, `token`, `secret`, `password`, `authorization` or `claim`. Summoner names and IDs (`puuid`, `summonerId`, `gameName`, `tagLine`, ...) and any UUID, including ones inside URIs, are replaced with a short hash by default, so you can still tell players apart. Pass `--no-redact` to keep them. The redaction is pattern-based, so look over the files before you share them.

`probe-output/` is gitignored.
