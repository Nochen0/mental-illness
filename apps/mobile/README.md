# mental-illness mobile

The phone app: pair with the agent, accept the match, ban and pick. Expo (SDK 58), Android first.

## Run it

You need a development build, not Expo Go: the agent talks plain `ws://` and `http://` on the LAN, and Android only allows that when the app is built with `usesCleartextTraffic` (set in `app.json`).

```
bun install                 # from the repo root
cd apps/mobile
bun run android             # first run builds the dev client (needs the Android SDK and a device or emulator)
bun run start               # later runs: Metro for the installed dev client
```

`bun run typecheck` and `bun test` (from the repo root) work without the Android SDK.

## How it works

- **No navigation stack.** `src/app/Router.tsx` picks the screen from the connection status and the agent's phase: pair, pair error, connecting, idle, queue, ready check, accepted, champ select. There is no router library.
- **One connection.** `src/connection/session.ts` owns pairing, the stored credentials (OS keystore), the `PhoneClient` from `packages/protocol`, reconnect with backoff and the status the screens render from. Screens read slices of it with `useSessionSelector`, so a component only rerenders when its slice changes.
- **Champion data** comes from Data Dragon at runtime (`src/champions`). Launch renders from a disk cache and never waits on the network; a background refresh swaps newer data in. An unknown champion id gets a placeholder and one throttled refresh. Nothing from Riot is committed.
- **Role icons** are fetched at runtime from CommunityDragon (the client's own position icons).
- **Zustand** is used for one thing: the splash behind the top of the screen, which champ select sets and the app shell draws.
- **Planning is its own phase** ("Declare intent"): tapping a champion hovers your pick. Once the ban phase starts, tapping is a ban hover instead. In the ban grid, champions a teammate is hovering carry that teammate's role icon, and are dimmed and not tappable when the queue forbids banning them.
- **Draft bans are simultaneous**, so the top splash only ever follows your own ban hover (greyed out). Picks are one at a time, so it follows whoever is picking.
- **Themes:** one theme for now (black and red). Colours and sizes live in `src/theme/tokens.ts`.
- **Skins:** splash and portrait URLs take a skin number that is always 0 today, so skin support can slot in later.

`design/preview.html` is the interactive design mock the screens were built from. Open it in a browser (it loads art and fonts live).

## What is not verified

Everything here has only run against the mock agent, as a bundle, and in unit tests. Not seen on a device or real client:

- Camera QR scanning, secure storage, and the cleartext `ws://` connection on a real phone.
- Greyed-out ban splash: it uses `mixBlendMode: "saturation"` over the image. If that doesn't render on a device it needs another approach.
- `expo-image` tinting the remote SVG role icons.
- The ready check length (12 seconds) is assumed; the agent only sends the elapsed seconds.
- Queue time is counted by the phone from when the queue screen appears; the agent doesn't send it.
- Telling the ban phase from the pick phase: the agent only sends who is active, not the action type. Picks come in simultaneous pairs, so the app calls it the ban phase while the queue has bans and either both teams are still active or no enemy ban has been revealed. A team that skips every ban could be mislabelled until picks start; this is untested against the real client.
- **Summoner spells:** once your pick is locked the loadout panel shows your two spells; tapping a slot opens a menu above it. The nine Summoner's Rift spells are a fixed list in the app (their ids do not change; only the icon URL uses the current game version). Choosing the spell that is in the other slot swaps them; that is how the client behaves as far as we know, not something we have seen. The `setSpells` write has only run against the mock.
- **Spell key labels:** the agent reads the key bound to each slot from `GET /lol-game-settings/v1/input-settings`, looking for `evtCastAvatarSpell1` and `evtCastAvatarSpell2`. That payload has never been recorded; the names are from memory. When the agent cannot find them the app shows no key labels at all, never a guess.
- Teammate ban hovers are not shown (bans are simultaneous and the agent only forwards completed ones). Enemy hovers are never visible in the client.
