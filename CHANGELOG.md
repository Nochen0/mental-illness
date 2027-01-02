# Changelog

Each release reads its notes from here. Add a section above the last one before you tag:
`## <version>`, or `## <version> - <title>`, followed by the notes.

## 0.1.7 - Turn alerts

- The desktop app notices the start of a match sooner, so the match-start notification arrives earlier. This only needs the new desktop app
- The match-started notification now vibrates. Update both apps: with an older desktop app, that notification no longer turns the screen on
- The phone now vibrates when your ban or pick starts, and the edge of the screen flashes during its last 10 seconds until you lock in. The app needs to be open on screen. You can turn the vibration off in settings. This only needs the new phone app
- Match-found and match-start notifications now turn the phone's screen on. It stays off if you've muted the notification or Do Not Disturb is on. This only needs the new phone app
- Enemy bans flip over a little more slowly during the ban reveal. This only needs the new phone app

## 0.1.6 - Push notifications

- Match-found and match-start notifications are now push notifications: they arrive even when the phone app is closed, and the "Connected to your PC" notification is gone. Update both apps: the new phone app needs the new desktop app. Your PC needs internet to send them, and they pass through Expo's and Google's push services
- In ranked lobbies, the phone warns you when the rank difference is too large to queue together, and won't start the queue. Update the desktop app too to see this
- The friend list is simpler: friends you've invited or who are in your lobby no longer show a button or label, and friends who declined get the usual Invite button
- During the pick phase the phone says "Waiting for others" instead of "Choosing…" when it isn't your turn
- Smoother fades and slides on 120 Hz screens, including the mode list and declining a match
- Fixed the phone app using more and more memory the longer it stayed connected
- Fixed the phone sometimes showing an outdated screen after a phone connected. Update the desktop app to get this
- The phone now notices when it has silently lost your PC, for example after it sleeps or Wi-Fi drops, and reconnects. A button no longer waits forever for an answer. Update the desktop app to get the reconnecting
- While your PC is offline, the phone keeps showing the offline message as it retries, instead of flipping to "Connecting" on every attempt
- If the desktop app sends something the phone app can't read, the phone now asks you to update it
- The phone applies each change from your PC all at once, so it no longer shows it half-updated for a moment. Update the desktop app too to get this
- If you run the agent from source, start it with `bun run dev` instead of `bun run start`
- The phone's "Open the League client" screen now has a shorter description

## 0.1.5 - Phone updates

- The phone app now offers new versions itself: it shows what's new, downloads the update and opens Android's installer. 0.1.4 and older can't do this, so install the new APK by hand this once
- The first time you update from the phone, Android asks you to allow installs from Mental Illness
- The desktop app's update card now shows what's new, with a window for the full release notes. You'll see it from the update after this one

## 0.1.4

- The invite list now includes offline friends, dimmed at the bottom
- Friends show what they're doing: in queue, in champ select, in game or spectating, with a colored status dot. Update the desktop app too to see this
- New invite buttons, and a check mark beside friends you've invited
- The list of game modes now slides open and closed without jittering

## 0.1.3

- You can leave the lobby from the phone. Update the desktop app too: the new phone app doesn't work with older versions of it
- The lobby shows everyone's summoner name instead of "Player 2"
- In ranked lobbies, everyone's rank for that queue shows beside their roles, and a warning icon appears when the League client reports a large skill gap
- The lobby's "Change mode" button is now a row above "Find match" that expands into the list of modes
- You can invite friends to your lobby from the phone, see who hasn't answered yet and invite someone again if they decline
- Tap a player in your lobby to kick them, make them leader or stop them from inviting others
- Lobby invites show up on the phone, where you can join or decline them
- The phone app now shows its version and protocol number in Settings and in the list of PCs, and the desktop app shows its protocol number in the footer
- Removed the "Switch or remove PC" link from most phone screens; tap the connection bar at the top instead
- The role filters use the League client's own data, so new champions such as Locke show up under their role

## 0.1.2 - Automatic updates

- The desktop app now offers new versions in its window. 0.1.1 can't update itself, so run the new setup file by hand this once
- Champion search is now a button beside the role filters
- The ban reveal has its own screen state, shows who picks first and counts down to the first pick
- Enemy bans flip over as they are revealed
- Only your own pick turn turns the phone blue, and each player card shows one label: PICKING, NEXT or YOU
- Fixed the pick timer starting several seconds too high, and the wrong player briefly showing as picking
- You can reread the delayed auto-accept warning from the info icon

## 0.1.1

- More compact champion select on the phone, leaving more room for the champion grid
- You can create a new lobby from the phone while the post-game screen is still open
