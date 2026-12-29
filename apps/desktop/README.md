# Mental Illness desktop

The Windows app: a small window and tray icon around the [agent](../agent/README.md), built with Tauri 2 and React.

- The agent is compiled into a sidecar and run with `--exit-with-parent`, so it stops whenever the app does.
- The window talks to the agent's control API through Rust; the control token never reaches the webview.
- An installed (release) build turns on "Start with Windows" at its first launch. Debug builds never do.

## Development

Needs Bun, Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/): on Windows the Microsoft C++ Build Tools and WebView2, on Linux the system libraries.

```
cd apps/desktop
bun run dev
```

UI edits hot reload. Edits to the agent or `packages/protocol` restart the agent, which dev builds run from source with `bun --watch` instead of the sidecar. Edits to `src-tauri` rebuild and relaunch the app.

Point `lockfilePath` in `config.json` at the [mock client](../agent/README.md#mock-league-client) to see a connected state without League. A dev build uses the same config dir and ports as an installed one, so quit the installed app first, and remove `lockfilePath` again when you're done.

## Building the installer

The `release` GitHub Actions workflow builds it on Windows, when run by hand or on a version tag, and attaches the `-setup.exe` to the workflow run under **Artifacts**. On a version tag it also publishes it in a GitHub release, next to the APK (see [the mobile README](../mobile/README.md#release-build)). On a Windows PC, `bun run build` here does the same; the installer lands in `src-tauri/target/release/bundle/nsis/`.

The version comes from `src-tauri/tauri.conf.json`.

## Updates

The app checks `latest.json` on the latest GitHub release at startup and every hour, and offers a newer version in its window. The workflow writes that file and signs the installer with the `TAURI_SIGNING_PRIVATE_KEY` repository secret; the app rejects anything the `pubkey` in `tauri.conf.json` doesn't match. **If the private key is lost, installed apps can no longer update** and users have to reinstall by hand. Debug builds never check.
