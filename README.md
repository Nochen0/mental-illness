# mental-illness

Run League of Legends from your Android phone while you're away from your desk: create a lobby, pick your roles, queue, accept the match, then ban, pick and set your runes.

**This is a LAN app: your phone and PC must be on the same network.** There is no relay server, so it doesn't work over the internet on its own.

mental-illness isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## How it works

A small program, the **agent**, runs on the Windows PC where League is installed. It talks to the League client on that PC, and your phone talks to the agent over your home network. There is no server in between and no account to make.

```
Android app  --your network-->  agent (Windows)  --localhost-->  League client
```

## What you can do

- Create a lobby, change its mode, pick your roles, start and cancel the queue
- Accept or decline the match, or let the PC auto-accept, with a notification on your phone
- Declare intent, ban and pick, trade champions and swap pick order or position
- Set summoner spells, runes, skin, chroma and ward
- Pair one phone with several PCs and switch between them

Champ select works in draft modes only. See [supported modes](#supported-modes).

## Install

You need a Windows PC (Windows 10 1809 or newer) with League, and an arm64 Android phone (Android 7 or newer) on the same network. There is no iOS build.

There is no desktop app yet, so you run the agent from its source and leave its window open while you play. A desktop app is on the way.

### 1. Start the agent on your PC

1. Install [Bun](https://bun.sh) by running this in PowerShell, then open a new terminal. The remaining steps work in any terminal:
   ```powershell
   powershell -c "irm bun.sh/install.ps1|iex"
   ```
2. Get the code. This needs [Git](https://git-scm.com/download/win):
   ```sh
   git clone --branch 0.1.0 https://github.com/Nochen0/mental-illness.git
   cd mental-illness
   bun install
   ```
3. Start the agent:
   ```sh
   cd apps/agent
   bun run start
   ```
4. If Windows Firewall asks, allow Bun on **private networks**. Your phone can't reach the agent otherwise.

With no phone paired yet, the agent prints a QR code that works once, for 5 minutes. League doesn't need to be open yet.

### 2. Install the app on your phone

1. Download the `.apk` from the [latest release](../../releases/latest).
2. Open it and allow installing from that source when Android asks.
3. Open the app and scan the QR code. If you can't scan it, use **Paste pairing code** with the code the agent prints under it.

Use the same version for the agent and the app.

### Day to day

Start the agent with `bun run start` in `apps/agent`. For the other commands, leave it running and open a second terminal in the same folder:

```sh
bun src/main.ts pair      # show a new QR code, to pair another phone or pair again
bun src/main.ts status    # what the running agent is doing
bun src/main.ts reset     # unpair every phone
```

To update, run these in the `mental-illness` folder with the new version number, then install that release's APK:

```sh
git fetch --tags
git checkout <version>
bun install
```

### If the phone can't connect

- Check that the phone and the PC are on the same network. Guest Wi-Fi often blocks devices from seeing each other.
- Check that Windows lists the network as private and that the firewall allows Bun (TCP port 8765).
- `bun src/main.ts status` shows the addresses the agent found. If the QR code holds the wrong one (VPNs and virtual adapters can cause this), set `publicUrl` in `%APPDATA%\lol-remote\config.json`, for example `ws://192.168.1.20:8765`, then restart and pair again.
- Logs are in `%APPDATA%\lol-remote\agent.log`.

## Supported modes

Lobby and queue support is wider than champ select support.

| | Lobby, roles, queue, ready check | Champ select (ban, pick, swaps, spells, runes) |
|---|---|---|
| **420** Ranked Solo/Duo | yes | yes |
| **440** Ranked Flex | yes | yes |
| **400** Normal Draft | yes | yes |
| **3110** Custom Draft | joined from the client; the leader can start the game from the phone | yes |
| **450** ARAM, **2400** ARAM Mayhem, **1750** Arena | yes | no |
| Any other non-custom lobby (Normal Blind, Swiftplay, ...) | can't be created from the phone, but if you're in one you can queue and accept | no |

- **Creating a lobby** (or changing its mode, as the party leader) is offered for the modes in `CREATABLE_QUEUES` (`packages/protocol/src/messages.ts`): Ranked Solo/Duo, Ranked Flex, Normal Draft, ARAM, ARAM Mayhem and Arena. The menu only shows the ones the client reports as available right now.
- **Starting the queue** works in any lobby, for the party leader (in a custom lobby it starts the game). Any member can cancel. Roles can be set in lobbies that have positions, and every party member's roles are shown. The phone won't start the queue until everyone has picked roles and no two members have the same pair, in either order. Custom lobbies take one role per player, and players may share it.
- **Champ select** is only driven for the draft queues (400, 420, 440, 3110). In any other mode, for example ARAM, you can queue and accept from the phone, but once champ select starts the phone says the mode isn't supported and you pick on the PC. The agent never acts on an unsupported champ select.

## Status

Version 0.1.0. The agent and the app have been tested against the real League client on Windows, including every feature listed here.

The League client API is undocumented, so a League patch can break any feature.

## Security

- The phone connects over plain `ws://`. **The device token is sent in plaintext on your network**, so use a network you trust, or put a tunnel such as Tailscale in front (the transport URL is configurable, no code change needed).
- Pairing is on demand: a window lasts 5 minutes, its 128-bit secret works once, and five wrong guesses close it. Failed attempts per address are rate limited. Only a SHA-256 hash of each device token is stored, never the token itself. Revoking a device closes its connection.
- The League client's lockfile token never leaves the PC, and the agent never handles Riot credentials.

## Unofficial and unsupported

The League client API (LCU) is not officially supported by Riot for third-party applications, and it can change on any patch. Riot requires products that serve players to be registered with it, and may restrict what they do. Check Riot's [current policy](https://developer.riotgames.com/docs/lol) before relying on this. Use at your own risk.

## Development

Needs [Bun](https://bun.sh). Development is on Linux, the agent targets Windows.

```
bun install
bun test packages apps
bun run typecheck
bun run build:agent      # dist/agent.exe, one file, no Bun install needed on the target
```

| Path | What |
|---|---|
| `packages/protocol` | Shared message types, state, events and zod schemas (agent and phone) |
| `apps/agent` | The agent. [Its README](apps/agent/README.md) covers the mock client, the control API and how it uses the LCU |
| `apps/mobile` | The Expo app for Android. [Its README](apps/mobile/README.md) covers building and design |
| `tools/lcu-probe` | Read-only recorder for studying the real client; [see its README](tools/lcu-probe/README.md) |

A desktop app that wraps the agent (window, tray, autostart) is in progress.

## License

MIT, see [LICENSE](LICENSE).
