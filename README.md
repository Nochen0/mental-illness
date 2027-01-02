# Mental Illness

Run League of Legends from your Android phone while you're away from your desk: create a lobby, pick your roles, queue, accept the match, then ban, pick and set your runes.

**This is a LAN app: your phone and PC must be on the same network.** It doesn't work over the internet on its own. Only the notifications do, because they're sent as push notifications.

Mental Illness isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## How it works

A small program, the **agent**, runs on the Windows PC where League is installed, either inside the desktop app or on its own from source. It talks to the League client on that PC, and your phone talks to the agent over your home network. There is no server in between and no account to make. The exception is notifications: the agent sends them through [Expo's push service](https://docs.expo.dev/push-notifications/overview/) and Google's.

```
Android app  --your network-->  agent (Windows)  --localhost-->  League client
```

## What you can do

- Create or leave a lobby, change its mode, pick your roles, start and cancel the queue
- Invite friends and see what they're doing, answer lobby invites, and kick or promote players in your lobby
- Accept or decline the match, or let the PC auto-accept, with push notifications when a match is found and when it starts. Both also turn the screen on
- A vibration when your ban or pick starts, and a flashing screen edge for its last 10 seconds
- Declare intent, ban and pick, trade champions and swap pick order or position
- Set summoner spells, runes, skin, chroma and ward
- Pair one phone with several PCs and switch between them

Champ select works in draft modes only. See [supported modes](#supported-modes).

### The desktop app

- Runs the agent for you, with no terminal window
- Starts with Windows in the system tray (on by default, can be switched off)
- Keeps running when you close the window; **Quit** in the tray menu stops it
- Shows whether League is connected and what you're doing (lobby, queue, champ select, in game)
- Pairs phones with a QR code or a copyable pairing code
- Lets you pick the pairing address if your PC has more than one
- Lists paired phones and lets you remove them
- Sets auto-accept: off, instant or delayed (experimental)
- If the agent stops, restarts it or opens the log folder

## Install

You need a Windows PC (Windows 10 1809 or newer) with League, and an arm64 Android phone (Android 7 or newer) on the same network. There is no iOS build.

### 1. Set up your PC

Use the desktop app, or [run the agent without it](#without-the-desktop-app).

1. Download `Mental.Illness_<version>_x64-setup.exe` from the [latest release](../../releases/latest) and run it. It isn't code-signed, so Windows SmartScreen may warn you: choose **More info**, then **Run anyway**.
2. It installs for your user only, without admin rights.
3. Open **Mental Illness**. If Windows Firewall asks, allow it on **private networks**. Your phone can't reach it otherwise.

With no phone paired yet, the window shows a QR code that works once, for 5 minutes. League doesn't need to be open yet.

### 2. Install the app on your phone

1. Download the `.apk` from the same release.
2. Open it and allow installing from that source when Android asks.
3. Open the app and scan the QR code. If you can't scan it, use **Copy pairing code** on the PC and **Paste pairing code** on the phone.

Use the same version on the PC and the phone. The desktop app offers new versions in its window; the phone app does the same from 0.1.5, and Android asks you to confirm the install. Phone versions 0.1.4 and older need the newer `.apk` installed by hand once. Paired phones stay paired. Version 0.1.1 and older can't update themselves, so install the newer setup file by hand once.

### Without the desktop app

You can run the agent from its source instead, and leave its terminal open while you play. Don't run it at the same time as the desktop app.

1. Install [Bun](https://bun.sh) by running this in PowerShell, then open a new terminal. The remaining steps work in any terminal:
   ```powershell
   powershell -c "irm bun.sh/install.ps1|iex"
   ```
2. Get the code. This needs [Git](https://git-scm.com/download/win):
   ```sh
   git clone --branch 0.1.7 https://github.com/Nochen0/mental-illness.git
   cd mental-illness
   bun install
   ```
3. Start the agent:
   ```sh
   cd apps/agent
   bun run dev
   ```
4. If Windows Firewall asks, allow Bun on **private networks**.

With no phone paired yet, the agent prints a QR code to scan, or a code to paste. For the other commands, leave it running and open a second terminal in the same folder:

```sh
bun src/main.ts pair      # show a new QR code, to pair another phone or pair again
bun src/main.ts status    # what the running agent is doing
bun src/main.ts reset     # unpair every phone
```

To update, run these in the `mental-illness` folder with the new version number:

```sh
git fetch --tags
git checkout <version>
bun install
```

### If the phone can't connect

- Check that the phone and the PC are on the same network. Guest Wi-Fi often blocks devices from seeing each other.
- Check that Windows lists the network as private and that the firewall allows the app, or Bun if you run from source (TCP port 8765).
- If the PC has several network addresses (VPNs and virtual adapters can cause this), pick another one under the QR code in the desktop app. An address that isn't listed, such as a tunnel, goes in `publicUrl` in `%APPDATA%\lol-remote\config.json`, for example `ws://my-pc.example:8765`; restart the app or agent afterwards.
- A paired phone keeps the address it paired with. If your router gives the PC a new one, pair again, or reserve the PC's address in the router.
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
- **Starting the queue** works in any lobby, for the party leader (in a custom lobby it starts the game). Any member can cancel. Roles can be set in lobbies that have positions, and every party member's roles are shown. The phone won't start the queue until everyone has picked roles and no two members have the same pair, in either order, or while a ranked party's rank difference is too large. Custom lobbies take one role per player, and players may share it.
- **Champ select** is only driven for the draft queues (400, 420, 440, 3110). In any other mode, for example ARAM, you can queue and accept from the phone, but once champ select starts the phone says the mode isn't supported and you pick on the PC. The agent never acts on an unsupported champ select.

## Status

Version 0.1.7. The agent and the phone app have been tested against the real League client on Windows, including every feature listed here as of 0.1.5. The desktop app installer has been tested on Windows too.

The League client API is undocumented, so a League patch can break any feature.

## Security

- The phone connects over plain `ws://`. **The device token is sent in plaintext on your network**, so use a network you trust, or put a tunnel such as Tailscale in front (the transport URL is configurable, no code change needed).
- Pairing is on demand: a window lasts 5 minutes, its 128-bit secret works once, and five wrong guesses close it. Failed attempts per address are rate limited. Only a SHA-256 hash of each device token is stored, never the token itself. Revoking a device closes its connection.
- The desktop app asks GitHub for new versions at startup and every hour. Updates install only when you choose to, and only if their signature matches.
- The phone app asks GitHub for new versions at startup and at most hourly while open. Android installs an update only if it's signed with the same key.
- Notifications go from the PC to Expo's push service and on to Google. They say a match was found or has started, and carry the phone's push token and an ID for the pairing. The token is stored on the PC with the paired phone.
- The League client's lockfile token never leaves the PC, and the agent never handles Riot credentials.

## Unofficial and unsupported

The League client API (LCU) is not officially supported by Riot for third-party applications, and it can change on any patch. Riot requires products that serve players to be registered with it, and may restrict what they do. Check Riot's [current policy](https://developer.riotgames.com/docs/lol) before relying on this. Use at your own risk.

## Development

Needs [Bun](https://bun.sh), and Rust for the desktop app. Development works on Windows and Linux; the PC side targets Windows. On Windows the agent can use the real League client, and on either system it can use the [mock client](apps/agent/README.md#mock-league-client).

```
bun install
bun test packages apps
bun run typecheck
```

GitHub Actions runs the tests and typecheck on pushes to `main` and on pull requests, and a release isn't published if they fail.

Run the apps from the root:

| Command | What it does |
|---|---|
| `bun run dev:desktop` | Desktop app from source |
| `bun run dev:agent` | Agent alone, without the desktop app |
| `bun run dev:mobile:install` | Builds the phone dev app and installs it (first time) |
| `bun run dev:mobile` | Metro for the installed phone dev app |
| `bun run build:desktop` | Desktop installer |

| Path | What |
|---|---|
| `packages/protocol` | Shared message types, state, events and zod schemas (agent and phone) |
| `apps/desktop` | The Windows app (Tauri) that runs the agent; [see its README](apps/desktop/README.md) |
| `apps/agent` | The agent. [Its README](apps/agent/README.md) covers the mock client, the control API and how it uses the LCU |
| `apps/mobile` | The Expo app for Android. [Its README](apps/mobile/README.md) covers building and design |
| `tools/lcu-probe` | Read-only recorder for studying the real client; [see its README](tools/lcu-probe/README.md) |

## License

MIT, see [LICENSE](LICENSE).
