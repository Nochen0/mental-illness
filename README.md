# mental-illness

Remote champ select for League of Legends, from your phone.

mental-illness isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing League of Legends.

## What it is

A small agent runs on the Windows PC where League is installed. It talks to the League client's local API (the LCU), and your phone connects to the agent over your local network to see the lobby, create a lobby, start and cancel the queue, accept the match, ban, pick, and change summoner spells and runes during champ select.

```
phone (Expo)  --ws://LAN-->  agent (Bun/TS, Windows)  --https/wss 127.0.0.1-->  League client (LCU)
                                  ^
                  Tauri shell (window, tray, autostart) talks to the agent's local control API
```

Status: the agent is built and tested against a mock League client. The Expo mobile app is built and not yet run on a device. The Tauri desktop shell comes last.

## Scope: draft modes only

Only draft queues are supported for now: **420** ranked solo/duo, **440** ranked flex, **400** normal draft and **3110** draft custom games. Blind pick, ARAM and every other queue are reported to the phone as unsupported and are never acted on.

Only 420 was verified against a real recording. The others are assumed to use the same ban and pick layout.

## Repo layout

| Path | What |
|---|---|
| `packages/protocol` | Shared message types, state, events and zod schemas (agent and phone) |
| `apps/agent` | The agent: LCU translation layer, champ select logic, state diffing |
| `apps/desktop` | Tauri shell (later) |
| `apps/mobile` | Expo app for Android (see [apps/mobile/README.md](apps/mobile/README.md)) |
| `tools/lcu-probe` | Read-only recorder for studying the real client; see its README |

## Develop

Needs [Bun](https://bun.sh). Development is on Linux, the agent targets Windows.

```
bun install
bun test packages apps
bun run typecheck
```

### Mock League client

The LCU only exists on Windows, so on Linux the agent runs against a mock: a stateful simulator that serves the endpoints the agent uses over TLS with basic auth, enforces whose turn it is, and plays a scripted ranked draft (lobby, queue, ready check, simultaneous bans, reveal, picks, game start).

```
cd apps/agent
bun run mock                 # writes ./.mock-lockfile and plays one draft
bun run mock /path/to/lockfile
```

Point the agent's lockfile path at that file. The mock reuses a committed throwaway TLS key (`apps/agent/mock/tls`), which is safe because it only ever listens on loopback.

The mock is built from what recordings showed. Where it had nothing to go on it guesses (see below), so passing against the mock does not prove the real client agrees.

### Running the agent

```
cd apps/agent
LOL_REMOTE_LOCKFILE=./.mock-lockfile bun run start    # against the mock; on Windows the default lockfile path is used
```

With no paired phone the agent opens a five-minute pairing window at start and prints a QR code. The code carries `{v, url, secret}`; the phone POSTs the secret and a device name to `<url>/pair` and gets back a device id and token. The first WebSocket message must be `auth` within two seconds. Settings live in `config.json` in the config dir (`%APPDATA%\lol-remote` on Windows, `~/.config/lol-remote` on Linux, or `LOL_REMOTE_CONFIG_DIR`): `phonePort` (8765), `controlPort` (8766), `lockfilePath`, `publicUrl` (the address put in the QR instead of the guessed LAN one, e.g. a Tailscale address), `controlAllowedOrigins`.

The control API listens on 127.0.0.1 only and needs `Authorization: Bearer <token>` from the `control-token` file in the config dir (readable only by the current user). It also rejects any `Host` other than `127.0.0.1`/`localhost` and any browser `Origin` not in `controlAllowedOrigins`, so a web page cannot drive it. A future desktop UI that makes requests from a webview must have its origin added there. Endpoints: `GET /status`, `POST /pairing` (opens a window, returns the QR as SVG and ASCII plus candidate addresses), `DELETE /pairing`, `GET /devices`, `DELETE /devices/:id`, `POST /reset`, `GET /logs?tail=N`.

### Commands

```
agent run [--debug]              start the agent (the default)
agent pair                       open a pairing window and print the QR code
agent status                     what the running agent is doing
agent reset [--yes]              revoke every paired device
agent autostart enable|disable [--yes]   start the agent at Windows login
agent autostart status
```

In development, `agent` is `bun src/main.ts` in `apps/agent`. `pair`, `status` and `reset` talk to the running agent over the control API, so they need it running and say so if it isn't. Only one agent can run: a second `run` can't bind the control port, notices the first answering, and exits.

`autostart enable` adds one value (`lol-remote`) under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` with `reg add`, which launches `"<path to agent.exe>" run` at login. It prints the exact command and asks first (`--yes` skips the question); `disable` runs `reg delete` the same way. Neither needs admin rights, and both refuse to run anywhere but Windows, and `enable` only from the compiled `agent.exe`. The agent starts in a console window; hiding it is a job for the desktop wrapper.

Logs go to `agent.log` in the config dir (info and up, rotated at 5 MB to `agent.log.1`). `run --debug` also logs debug messages and writes every raw League client message to `debug/lcu-<time>.jsonl` (stops at 50 MB). Anything that looks like a credential is redacted before it is written (secret-like key names, JWTs and UUIDs), but keep these files private anyway: they hold your match data.

### Building for Windows

```
bun run build:agent      # dist/agent.exe, one file, no Bun install needed on the target
```

## How the phone stays in sync

The phone connects, authenticates, and receives a full `state` snapshot, then small typed `event` messages. Each message carries a sequence number, and a gap means the phone sends `resync` to get a fresh snapshot. The agent derives events by diffing its own trimmed view of the client, and the same `applyEvent` reducer in `packages/protocol` is used by the agent's tests and the phone. On a recorded ranked draft the events came to about 17% of the size of resending snapshots.

## Security

- The phone connects over plain `ws://`. **The device token is sent in plaintext on your network**, so use a network you trust, or put a tunnel such as Tailscale in front (the transport URL is configurable, no code change needed).
- Pairing is on demand: a window lasts 5 minutes, its 128-bit secret works once, and five wrong guesses close it. Failed attempts per address are rate limited. Only a SHA-256 hash of each device token is stored, never the token itself. Revoking a device closes its connection.
- The League client's lockfile token never leaves the PC, and the agent never handles Riot credentials.

## Unofficial and unsupported

The LCU API is undocumented and unsupported by Riot, and it can change on any patch. Riot has said that third-party tools using it should be registered with Riot, and its policy has restricted some uses in the past, so check the current policy yourself before relying on this. Use at your own risk.

## Assumptions and things to revisit

These come from reading the client's behavior in recordings, not from documentation.

- **Verified queue:** only 420 has been recorded. 400, 440 and 3110 are assumed to match it.
- **Bans:** the session's `bans` object stayed empty in a real draft, so bans are read from the actions. Enemy bans stay hidden until the reveal.
- **Available champions:** the client's pickable and bannable lists did not exclude banned or picked champions, so availability is computed from the actions instead.
- **Names:** in ranked solo only the local player's name was visible, every other player was `HIDDEN`. The phone gets `name: null` and labels those players itself. Enemy names are never sent. The anonymous labels the client shows (like Krug or Raptor) were not found in the data, and where they come from is unknown.
- **Declaring intent is a hover on the pending pick action.** Recordings show teammates' `championPickIntent` changing during planning and a pending pick carrying the hovered champion, so the agent allows `hover` on a pending pick during planning and the ban phase. The write itself has not run against a real client. Bans and locks need the ban/pick phase: the client reports your ban as in progress during planning, but the agent refuses it there. **Verify on Windows.**
- **Write calls are untested against the real client.** Hover, lock, ban, spell, rune and ready-check-accept requests only run against the mock so far. The mock guesses: the shape of error responses (it answers 404 or 500 with a generic body), a rune page cap of 3, that `PUT /lol-perks/v1/currentpage` takes the bare page id, and that creating a page needs the page fields plus `current: true`.
- **Credential discovery:** the lockfile first, then the `LeagueClientUx.exe` command line through PowerShell (`wmic` is deprecated). Only an `https` lockfile is accepted. On Linux there is no command-line fallback.
- **Reconnection:** a missing client is retried every 15 seconds and never ends the process. The lockfile is re-read on every retry, so a restarted client (new port and password) and a stale password (401) both recover on their own, within one retry interval. The first attempt is immediate, so starting the agent while the client is already open connects at once.
- **Which events:** only the gameflow phase, the ready check, the lobby (`/lol-lobby/v2/lobby`) and the champ select session are watched, from the single `OnJsonApiEvent` subscription. The client publishes the session on two URIs, and only `/lol-champ-select/v1/session` is used. The queue ID comes from that session, so it's null outside champ select.
- **Free champions:** the owned list counts free-to-play champions as available. Unverified.
- **Bannable champions:** the agent derives them as every champion in the game (`/lol-champ-select/v1/all-grid-champions`) minus completed bans and picks. Champions teammates are hovering stay in the list: the phone dims them when the session says banning them is not allowed (`disallowBanningTeammateHoveredChampions`), and the ban command refuses them. If the grid is unavailable the command fails; it never falls back to the owned list, because you can only pick owned champions but may ban any. **The grid's payload shape is unverified; the mock's version is a guess.**
- **Commands run one at a time**, and accepting re-reads the ready check from the client first. Starting the queue re-reads the lobby the same way; it works in any non-custom lobby (not only draft) and only for the party leader; any member can cancel the queue. Fill is only accepted as a second role. A lobby can be created (or its mode changed by the leader) for the modes in `CREATABLE_QUEUES` (`POST /lol-lobby/v2/lobby` with a `queueId`; a real client accepted the request shape). The menu only offers the modes the client reports as `Available` on `GET /lol-game-queues/v1/queues`; that answer's shape was never recorded, so when it can't be read every curated mode is offered and the agent logs a `queues` line with what it got. Starting a custom game is left to the League client. The start and cancel calls (`POST`/`DELETE /lol-lobby/v2/lobby/matchmaking/search`) are not yet checked against a real client.
- **Logs** served by the control API are an in-memory buffer of the last 500 entries; the full history is in `agent.log`.
- **Single instance** relies on the control port: if another program holds that port, the agent says so and exits instead of guessing.
- **Credential fallback:** instead of `--app-port`/`--remoting-auth-token` flags, the agent reads the same values from the running client's command line when the lockfile is missing.
- **Swaps:** champion trades and pick-order swaps are supported: the session's `trades` and `pickOrderSwaps` become `available`/`sent`/`received`/`busy`/`invalid`, and the phone can request, cancel, accept and decline through `POST /lol-champ-select/v1/session/{champion-swaps|pick-order-swaps}/{id}/{request|cancel|accept|decline}`. A real ranked solo/duo draft recorded `AVAILABLE`, `INVALID` and `BUSY` (a pair mid-swap; ids are reissued after one), and showed the client keeps a pick-order swap `AVAILABLE` for teammates who already locked in, so the phone also checks `pickLocked` and my own pick. `SENT` and `RECEIVED` and all four writes are still assumed (any unknown state is treated as `invalid`). The agent's `swap` guard and the phone both follow the client's own state rather than the phase. **Verify on Windows.** Position swaps are not supported.

### Mobile app

The mobile app has only run against the mock agent and as a bundle, never on a phone or against a real client. See [apps/mobile/README.md](apps/mobile/README.md) for what is unverified there. Skin support (choosing skins and showing skin splash art) is deliberately left for later.

## License

MIT, see [LICENSE](LICENSE).
