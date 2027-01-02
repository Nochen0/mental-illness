# Mental Illness mobile

The phone app: pair with one or more PCs, create a lobby and queue, accept the match, then ban, pick, swap and set spells and runes. Expo (SDK 58), Android first. Tested on a real Android phone against the real League client.

## Run it

You need a development build, not Expo Go: the agent talks plain `ws://` and `http://` on the LAN, and Android only allows that when the app is built with `usesCleartextTraffic` (set in `app.json`).

```
bun install                 # from the repo root
cd apps/mobile
bun run dev:install         # first run builds the dev client (needs the Android SDK and a device or emulator)
bun run dev                 # later runs: Metro for the installed dev client
```

This works on Windows and Linux.

`bun run typecheck` and `bun test` (from the repo root) work without the Android SDK.

## How it works

- **No navigation stack.** `src/app/Router.tsx` picks the screen from the connection status and the agent's phase: pair, pair error, connecting, idle, lobby, queue, ready check, champ select. There is no router library.
- **Several PCs.** The phone can be paired with more than one agent. The PC sheet lists them with whether each is online, switches between them, adds one (scan or paste a code) and removes one.
- **One connection.** `src/connection/session.ts` owns pairing, the stored credentials (OS keystore), the `PhoneClient` from `packages/protocol`, reconnect with backoff and the status the screens render from. Screens read slices of it with `useSessionSelector`, so a component only rerenders when its slice changes.
- **Champion data** comes from Data Dragon at runtime (`src/champions`). Launch renders from a disk cache and never waits on the network; a background refresh swaps newer data in. An unknown champion id gets a placeholder and one throttled refresh. Rune trees are cached the same way, and every champion, rune, shard, summoner spell, role and client icon is saved on the phone (`src/storage/iconStore.ts`), so they show offline. Nothing from Riot is committed.
- **Role icons** are the client's own position icons, fetched at runtime from CommunityDragon and then saved like the rest.
- **Zustand** holds the splash behind the top of the screen (set by champ select, drawn by the app shell) and this phone's own settings (`src/settings/localPrefs.ts`, saved to `local-prefs.json`).
- **Settings** open from the gear next to the connection bar, as a bottom sheet over the current screen (`src/settings/SettingsSheet.tsx`). "This phone" holds keep screen on, vibrate on your turn, match-found notifications and match-start notifications. "On this PC" holds auto-accept, which is stored on the agent and read and written through `usePcPrefs` (see "Settings sync" in the [agent README](../agent/README.md#settings-sync)). The section goes read-only when the PC is offline or its agent is too old. Each section is its own component built from the row primitives in `src/settings/rows/`. To add a setting, add a key to `LocalPrefs` (phone) or `PcPrefs` in `packages/protocol/src/prefs.ts` (PC), then add a row.
- **Updates.** A release build checks the latest GitHub release at launch and, at most hourly, while open. It shows the release notes, downloads the APK and hands it to Android's installer, which asks for permission the first time. Nothing shows during matchmaking, the ready check or champ select. Dev builds don't check (`src/update`).
- **Notifications** are Expo push notifications sent by the agent (`src/alerts`), so they arrive with the app closed. The app registers its push token with the connected PC. **Accept** on a match-found notification opens the app, connects to the PC that sent it and accepts, which only works on the PC's network. A PC that is offline when you turn a toggle off or remove it isn't told, and may keep sending until it hears from the app again.
- **Screen wake.** A match-found or match-start push turns the screen on, unless Do Not Disturb is on or the notification is muted. A push reaches a closed app without starting JavaScript, so this is a native service (`modules/wake-screen`) that takes the messages first and passes them on to `expo-notifications`.
- **Custom games.** The party leader can start the game from the phone. Each player takes one role, and players may share it.
- **Lobby and queue.** From idle you can create a lobby for the modes the agent offers (Ranked Solo/Duo, Ranked Flex, Normal Draft, ARAM, ARAM Mayhem, Arena). In a lobby with positions you pick two roles; the leader starts the queue, anyone can cancel it, and the ready check can be accepted or declined (hold to decline).
- **In the lobby** you can leave, change the mode (the leader), and tap a player to kick them, make them leader or stop them inviting others. Ranked lobbies show each player's rank, warn about a large skill gap, and block the queue when the rank difference is too large. Lobby invites you receive can be joined or declined.
- **Inviting friends.** The friend list shows who is online, away, in queue, in champ select or in a game, with offline friends dimmed at the bottom. Offline friends can't be invited.
- **Champ select is draft only** (Normal Draft, Ranked Solo/Duo, Ranked Flex, Custom Draft). In any other mode, such as ARAM, queueing and accepting work from the phone, but champ select shows a "not supported" message and you pick on the PC. See the scope table in the [root README](../../README.md#supported-modes).
- **Turn alerts:** the phone vibrates when your ban or pick starts, and the screen edge flashes through its last 10 seconds until you lock in. Both need the app open on screen.
- **Planning is its own phase** ("Declare intent"): tapping a champion hovers your pick. Once the ban phase starts, tapping is a ban hover instead. In the ban grid, champions a teammate is hovering carry that teammate's role icon, and are dimmed and not tappable when the queue forbids banning them.
- **Draft bans are simultaneous**, so the top splash only ever follows your own ban hover (greyed out). Picks are one at a time, so it follows whoever is picking.
- **Animations:** one-off ease-outs use `glide` (`src/theme/glide.ts`), a spring that stays smooth on 120 Hz screens, where native `Animated.timing` runs at 60 FPS.
- **Themes:** one theme for now (black and red). Colours and sizes live in `src/theme/tokens.ts`.
- **Swaps:** champion trades and pick-order swaps show as a banner you can accept or decline, and you can request one from a teammate's card.
- **Summoner spells:** once your pick is locked the loadout panel shows your two spells; tapping a slot opens a menu above it. The nine Summoner's Rift spells are a fixed list in the app (only the icon URL uses the current game version). Choosing the spell in the other slot swaps them. Slots are labelled with the keys bound in the client when the agent can read them.
- **Wards:** beside the spells, the equipped ward opens a menu of the wards you own. Changing it changes your account's loadout, so it stays after the game.
- **Runes:** one select lists the client's recommended pages for your champion and role, then your own pages.
  - Selecting **your own page** makes it current in the client. Edits to it stay on the phone until you save.
  - Selecting a **recommended page**, and every edit to it, is applied at once to a separate page called **`Mobile`** that the agent creates and reuses, so your own pages are never overwritten. The `Mobile` page itself is not listed.
  - If your pages are full and there is no `Mobile` page yet, the app asks you to delete one in the client.
- **Skins:** once your pick is locked the splash card is also the skin picker. Swiping to a skin you own, or tapping its card in the deck below, chooses it; skins you don't own are greyed. Skins you own come first. If you own chromas of a skin, a button on the splash shows the one in use and opens a popup with each one's model on Summoner's Rift. Chromas you don't own are not listed. The models come from CommunityDragon. Teammates' cards still show default art.

The HTML files in `design/` are the interactive design mocks the screens were built from. Open one in a browser (it loads art and fonts live).

## Push setup

Push needs an Expo project and a Firebase project. The repo holds their public settings: `extra.eas.projectId` in `app.json` and `google-services.json`. The Firebase service account key is uploaded to Expo with `eas credentials` and never committed. A fork has to replace all three with its own.

## Release build

To release, raise `version` and `android.versionCode` in `app.json` (and the other version numbers in the repo), add a section for the version to [`CHANGELOG.md`](../../CHANGELOG.md), commit, then push a tag named after the version, such as `0.1.5`. The `release` GitHub Actions workflow builds the installer and the APK, signs the APK and publishes a GitHub release with both, using the title and notes from the changelog.

The workflow needs two repository secrets: `ANDROID_KEYSTORE_BASE64` (the keystore, `base64 -w0`) and `ANDROID_KEYSTORE_PASSWORD`.

To build the APK on your own machine instead (on Windows, run these in Git Bash and use `apksigner.bat`):

The launcher icons in `assets/` are rendered from `design/icon/*.svg`. `prebuild` copies them into the Android project.

```
cd apps/mobile
bunx expo prebuild --platform android
cd android && ./gradlew assembleRelease      # app/build/outputs/apk/release/app-release.apk
```

The generated project signs release builds with the public debug key, so re-sign the APK with your own key before sharing it:

```
"$ANDROID_HOME"/build-tools/<version>/apksigner sign --ks ~/keys/mental-illness.jks \
  --out "Mental Illness-<version>.apk" app/build/outputs/apk/release/app-release.apk
```

Android only treats a build as an update if `android.versionCode` went up and the signing key is the same. Release builds are arm64 only.

## Notes

- The ready check length (12 seconds, `READY_CHECK_SECONDS` in the protocol package) is the client's; the agent only sends the elapsed seconds. The "Auto-accepting in Ns" line on the ready check is counted on that same elapsed value, never the phone's clock.
- Opening the app clears its notifications. With auto-accept on, the match-found notification says it's accepting and has no Accept button.
- Queue time is counted by the phone from when the queue screen appears; the agent doesn't send it.
- The agent sends who is active, not the action type, so the app tells the ban phase from the pick phase itself: it is the ban phase while the queue has bans and either both teams are still active or no enemy ban has been revealed.
- Teammate ban hovers are not shown (bans are simultaneous and the agent only forwards completed ones). Enemy hovers are never visible in the client.
