# mental-illness desktop

The Windows app: a small window and tray icon around the [agent](../agent/README.md), built with Tauri 2 and React.

- The agent is compiled into a sidecar and run with `--exit-with-parent`, so it stops whenever the app does.
- The window talks to the agent's control API through Rust; the control token never reaches the webview.
- An installed (release) build turns on "Start with Windows" at its first launch. Debug builds never do.

## Development

Needs Bun, Rust and, on Linux, the [Tauri system libraries](https://tauri.app/start/prerequisites/).

```
cd apps/desktop
bun run dev
```

Point `lockfilePath` in `config.json` at the [mock client](../agent/README.md#mock-league-client) to see a connected state on Linux.

## Building the installer

The `desktop` GitHub Actions workflow builds it on Windows, when run by hand or on a version tag. The `-setup.exe` is attached to the workflow run under **Artifacts**. On a Windows PC, `bun run build` here does the same; the installer lands in `src-tauri/target/release/bundle/nsis/`.

The workflow doesn't publish releases: attach the `-setup.exe` to the release by hand, next to the APK. The version comes from `src-tauri/tauri.conf.json`.
