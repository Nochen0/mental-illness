# mental-illness agent

The program that runs on the PC with League. For installing and everyday use, see the [root README](../../README.md).

```
phone (Expo)  --ws://LAN-->  agent (Bun/TS, Windows)  --https/wss 127.0.0.1-->  League client (LCU)
```

A desktop app that wraps the agent is planned; it would use the local control API described below.

## Mock League client

The LCU only exists on Windows, so on Linux the agent runs against a mock: a stateful simulator that serves the endpoints the agent uses over TLS with basic auth, enforces whose turn it is, and plays a scripted ranked draft (lobby, queue, ready check, simultaneous bans, reveal, picks, game start).

```
cd apps/agent
bun run mock                 # writes ./.mock-lockfile and plays one draft
bun run mock /path/to/lockfile
```

Point the agent's lockfile path at that file. The mock reuses a committed throwaway TLS key (`apps/agent/mock/tls`), which is safe because it only ever listens on loopback.

The mock is built from recordings of the real client and has been checked against it. It is a development and test tool; the real client is what the agent is tested against before a change ships.

## Running from source

```
cd apps/agent
LOL_REMOTE_LOCKFILE=./.mock-lockfile bun run start    # against the mock; on Windows the default lockfile path is used
```

With no paired phone the agent opens a five-minute pairing window at start and prints a QR code. The code carries `{v, url, secret}`; the phone POSTs the secret and a device name to `<url>/pair` and gets back a device id and token. The first WebSocket message must be `auth` within two seconds. Settings live in `config.json` in the config dir (`%APPDATA%\lol-remote` on Windows, `~/.config/lol-remote` on Linux, or `LOL_REMOTE_CONFIG_DIR`): `phonePort` (8765), `controlPort` (8766), `lockfilePath`, `publicUrl` (the address put in the QR instead of the guessed LAN one, e.g. a Tailscale address), `controlAllowedOrigins`.

Settings changed from the phone (currently only auto-accept) are a separate file, `prefs.json`, in the same dir. They belong to the PC, not to a phone: any paired phone can change them, and every connected phone sees the change. Removing the last paired phone resets them to the defaults (auto-accept off). If the file can't be read, it's set aside and the defaults apply.

The control API listens on 127.0.0.1 only and needs `Authorization: Bearer <token>` from the `control-token` file in the config dir (readable only by the current user). It also rejects any `Host` other than `127.0.0.1`/`localhost` and any browser `Origin` not in `controlAllowedOrigins`, so a web page cannot drive it. A future desktop UI that makes requests from a webview must have its origin added there. Endpoints: `GET /status`, `POST /pairing` (opens a window, returns the QR as SVG and ASCII plus candidate addresses), `DELETE /pairing`, `PUT /address` (`{url}`, one of the addresses `POST /pairing` listed; saved as `pairingUrl`), `PUT /prefs` (`{baseRev, values}`, same rules as the phone's `setPrefs`), `GET /devices`, `DELETE /devices/:id`, `POST /reset`, `GET /logs?tail=N`.

## Commands

```
agent run [--debug]              start the agent (the default)
agent run --exit-with-parent     stop when stdin closes (used by the desktop app)
agent pair                       open a pairing window and print the QR code
agent status                     what the running agent is doing
agent reset [--yes]              revoke every paired device
agent autostart enable|disable [--yes]   start the agent at Windows login
agent autostart status
```

From source, `agent` is `bun src/main.ts` in `apps/agent`, and `bun run start` is the same as `agent run`. `pair`, `status` and `reset` talk to the running agent over the control API, so they need it running and say so if it isn't. Only one agent can run: a second `run` can't bind the control port, notices the first answering, and exits.

`autostart enable` adds one value (`lol-remote`) under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` with `reg add`, which launches `"<path to agent.exe>" run` at login. It prints the exact command and asks first (`--yes` skips the question); `disable` runs `reg delete` the same way. Neither needs admin rights, and both refuse to run anywhere but Windows, and `enable` only from the compiled `agent.exe`. The agent starts in a console window; hiding it is a job for the desktop wrapper.

Logs go to `agent.log` in the config dir (info and up, rotated at 5 MB to `agent.log.1`). `run --debug` also logs debug messages and writes every raw League client message to `debug/lcu-<time>.jsonl` (stops at 50 MB). Anything that looks like a credential is redacted before it is written (secret-like key names, JWTs and UUIDs), but keep these files private anyway: they hold your match data.

## How the phone stays in sync

The phone connects, authenticates, and receives a full `state` snapshot, then small typed `event` messages. Each message carries a sequence number, and a gap means the phone sends `resync` to get a fresh snapshot. The agent derives events by diffing its own trimmed view of the client, and the same `applyEvent` reducer in `packages/protocol` is used by the agent's tests and the phone. On a recorded ranked draft the events came to about 17% of the size of resending snapshots.

### Settings sync

PC prefs travel through the same channel. The snapshot carries `prefs: {rev, values}`, and every change after that arrives as a `prefs` event. A phone writes with the `setPrefs` command, which sends the whole `values` object plus the `baseRev` it was editing from. The agent accepts it only if `baseRev` is still the current rev. It then bumps the rev, saves the file, and broadcasts the change. Otherwise it answers `staleRev` along with the current prefs. In that case the phone re-applies just the fields it changed on top of those and retries once. Settings that only affect the phone (keep screen on, match-found and match-start notifications) never leave it.

### Loading screen

The League client's `InProgress` phase starts when the game launches, not when the loading screen ends. While in that phase the agent asks the game's own [Live Client Data API](https://developer.riotgames.com/docs/lol#game-client-api) (`127.0.0.1:2999`) every 4 seconds until it lists `GameStart`, then stops. The phone shows "Loading" until then and can notify you when the match starts.

Protocol 2 added prefs and auto-accept. The agent still accepts protocol 1 phones but doesn't send them the `prefs` or `autoAccept` events, which they couldn't parse. A protocol 2 phone talking to a protocol 1 agent is told to update the agent.

### Auto-accept

Auto-accept runs on the agent, so it still works while the phone is locked or Android has paused the app. It has three modes:

- **Off** (default).
- **Instant**: accepts as soon as the ready check appears.
- **Delayed**: experimental, and the phone only allows it after the user acknowledges a warning.

A delayed accept is measured on the League client's own ready-check timer, re-anchored on every update. It fires when that timer reaches the chosen second, which is capped at 8 so at least 4 of the 12 seconds remain. The agent accepts through the normal `accept` path, which re-checks the ready check with the client first. It cancels if the player answers, the ready check ends, or the setting is turned off. The state's `autoAcceptAt` tells phones when it will fire, and every decision is logged.

**Why delayed is not recommended:** Riot's servers enforce the deadline, and the agent only sees the client's copy of the timer. That copy counts in whole seconds, trails the server by network latency, and can stall when the PC is busy, so a timer can only promise "not before", never "exactly at". A late accept counts as a missed ready check: you're removed from queue, and repeated misses bring queue penalties. The cap lowers that risk but can't remove it.

### Settings sync

PC prefs travel through the same channel. The snapshot carries `prefs: {rev, values}`, and every change after that arrives as a `prefs` event. A phone writes with the `setPrefs` command, which sends the whole `values` object plus the `baseRev` it was editing from. The agent accepts it only if `baseRev` is still the current rev. It then bumps the rev, saves the file, and broadcasts the change. Otherwise it answers `staleRev` along with the current prefs. In that case the phone re-applies just the fields it changed on top of those and retries once. Settings that only affect the phone (keep screen on, match-found and match-start notifications) never leave it.

### Loading screen

The League client's `InProgress` phase starts when the game launches, not when the loading screen ends. While in that phase the agent asks the game's own [Live Client Data API](https://developer.riotgames.com/docs/lol#game-client-api) (`127.0.0.1:2999`) every 4 seconds until it lists `GameStart`, then stops. The phone shows "Loading" until then and can notify you when the match starts.

The current protocol is version 3. Protocol 2 added prefs and auto-accept. The agent still accepts protocol 1 phones but doesn't send them the `prefs` or `autoAccept` events, which they couldn't parse. A protocol 2 phone talking to a protocol 1 agent is told to update the agent.

### Auto-accept

Auto-accept runs on the agent, so it still works while the phone is locked or Android has paused the app. It has three modes:

- **Off** (default).
- **Instant**: accepts as soon as the ready check appears.
- **Delayed**: experimental, and the phone only allows it after the user acknowledges a warning.

A delayed accept is measured on the League client's own ready-check timer, re-anchored on every update. It fires when that timer reaches the chosen second, which is capped at 8 so at least 4 of the 12 seconds remain. The agent accepts through the normal `accept` path, which re-checks the ready check with the client first. It cancels if the player answers, the ready check ends, or the setting is turned off. The state's `autoAcceptAt` tells phones when it will fire, and every decision is logged.

**Why delayed is not recommended:** Riot's servers enforce the deadline, and the agent only sees the client's copy of the timer. That copy counts in whole seconds, trails the server by network latency, and can stall when the PC is busy, so a timer can only promise "not before", never "exactly at". A late accept counts as a missed ready check: you're removed from queue, and repeated misses bring queue penalties. The cap lowers that risk but can't remove it.

## How the agent uses the client

All of this was worked out from recordings of the real client and has since been tested against it. The LCU is undocumented, so any of it can change with a patch.

- **Credentials:** the lockfile first, then the `LeagueClientUx.exe` command line through PowerShell (`wmic` is deprecated). Only an `https` lockfile is accepted. On Linux there is no command-line fallback.
- **Reconnection:** a missing client is retried every 15 seconds and never ends the process. The lockfile is re-read on every retry, so a restarted client (new port and password) and a stale password (401) both recover on their own. The first attempt is immediate.
- **Events:** only the gameflow phase, the ready check, the lobby (`/lol-lobby/v2/lobby`) and the champ select session (`/lol-champ-select/v1/session`) are watched, from the single `OnJsonApiEvent` subscription. The queue id in champ select comes from the session.
- **Commands run one at a time**, so two phones (or a double tap) cannot interleave their calls. Accepting re-reads the ready check first, and starting the queue or setting roles re-reads the lobby first. Fill is only accepted as a first role, with no second.
- **Lobbies:** created with `POST /lol-lobby/v2/lobby` and a `queueId`. The mode menu is filtered by `GET /lol-game-queues/v1/queues`; if that can't be read, every curated mode is offered and the client has the last word. The queue is started and cancelled with `POST`/`DELETE /lol-lobby/v2/lobby/matchmaking/search`.
- **Bans:** the session's `bans` object stays empty in draft, so bans are read from the actions. Enemy bans stay hidden until the reveal.
- **Available champions** are computed from the actions, because the client's pickable and bannable lists don't exclude banned or picked champions. Bannable champions are every champion in the game (`/lol-champ-select/v1/all-grid-champions`) minus completed bans and picks; you can only pick owned (or free) champions but may ban any. Champions a teammate is hovering stay in the list, and are refused when the session sets `disallowBanningTeammateHoveredChampions`.
- **Declaring intent** is a hover on your pending pick action, allowed during planning and the ban phase. Bans and locks need their own phase.
- **Names:** in ranked, other players' names are `HIDDEN`. The phone gets `name: null` and labels those players itself. Enemy names are never sent.
- **Draft order:** each group of pick actions in the session is one turn, sent as `pickTurns`. The phone takes picking, next, pick numbers and first pick from it.
- **Swaps:** champion trades, pick-order swaps and position swaps come from the session's `trades`, `pickOrderSwaps` and `positionSwaps` as `available`/`sent`/`received`/`busy`/`invalid`, and the phone can request, cancel, accept and decline through `POST /lol-champ-select/v1/session/{champion-swaps|pick-order-swaps|position-swaps}/{id}/{op}`. The session carries no request time, so the agent notes when it first sees a swap `sent` or `received` and sends `msLeft` out of an assumed 15 seconds. The client keeps a pick-order swap `AVAILABLE` for teammates who already locked in, so the phone also checks `pickLocked`.
- **Custom games** are started with `POST /lol-lobby/v1/lobby/custom/start-champ-select`, falling back to the matchmaking search if the client refuses. Custom lobbies pass through `Matchmaking` and `ReadyCheck` on the way to champ select, which the agent reports as still being in the lobby.
- **Summoner spells** are set with the session's `my-selection`. The key labels on the spell slots come from `GET /lol-game-settings/v1/input-settings`; if they can't be read the phone shows no labels rather than a guess.
- **Wards** are read from the ward inventory and written to the account loadout (`PATCH /lol-loadouts/v4/loadouts/{id}`).
- **Runes, and the "Mobile" page:** the phone lists the client's recommended pages for your champion and role (`/lol-perks/v1/recommended-pages/...`, Summoner's Rift) followed by your own pages.
  - Picking one of **your own pages** just selects it (`PUT /lol-perks/v1/currentpage`). Edits to it stay on the phone until you press save, which updates that page.
  - Picking a **recommended page**, and every edit to one, is written to a separate page named **`Mobile`** that the agent creates and then reuses, and that page is made current. Your own pages are never overwritten or deleted to apply a recommendation. The `Mobile` page is hidden from the list on the phone.
  - If you're at the page cap and no `Mobile` page exists, the agent tries a temporary page; if the client refuses that too, the phone asks you to delete a page in the client.
- **Logs** served by the control API are an in-memory buffer of the last 500 entries; the full history is in `agent.log`.
- **Single instance** relies on the control port: if another program holds that port, the agent says so and exits instead of guessing.
- **Skins:** once your pick is locked the phone lists the champion's skins and chromas from `GET /lol-champ-select/v1/skin-carousel-skins`, and chooses one with `selectedSkinId` on `my-selection`.
