---
name: release
description: Release a new version of Mental Illness. Use when the user asks to release, ship, tag or publish a version.
---

# Release

Versions look like `0.1.5`, with no `v`. Ask which version if the user didn't say.

## Prepare

1. Set the version in:
   - `apps/agent/package.json`, `apps/desktop/package.json`, `apps/mobile/package.json`, `packages/protocol/package.json`
   - `apps/desktop/src-tauri/tauri.conf.json`, `apps/desktop/src-tauri/Cargo.toml`, `apps/desktop/src-tauri/Cargo.lock` (`mental-illness-desktop` only)
   - `apps/mobile/app.json`: `expo.version`, and raise `expo.android.versionCode` by 1, or phones won't see an update
   - `README.md`: the `git clone --branch` command and the Status section
2. Run `bun install` to update `bun.lock`.
3. In `CHANGELOG.md`, rename `## Unreleased` to `## <version>` or `## <version> - <title>`. Say if the desktop or phone app must be updated too, for example when `PROTOCOL_VERSION` changed.
4. Check that the READMEs match what the version does. Don't claim something was tested unless it was.

## Check

```sh
bun test packages apps
bun run typecheck
(cd apps/desktop/src-tauri && cargo check)
bash .github/release-notes.sh <version> body
git status
```

`git status` must show nothing temporary, such as sample data added to try out a screen.

## Publish

Only when the user has asked for the release.

```sh
git commit -am "release <version>"   # git add any new files first
git tag <version>
git push origin main <version>
```

The tag starts `.github/workflows/release.yml`, which takes about 11 minutes. Follow it with `gh run watch`, then confirm that the release is no longer a draft and has the setup `.exe`, the `.apk` and `latest.json`. The "latest" download link can lag behind for a few minutes.
