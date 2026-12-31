# Repository rules

## Skills

Read the matching file before the work, even if your harness doesn't load skills by itself:

- Writing or changing a React component: `.claude/skills/react-components/SKILL.md`
- Writing or reviewing code comments: `.claude/skills/code-comments/SKILL.md`
- Releasing a version: `.claude/skills/release/SKILL.md`

## UI changes

- Show the design first and write no app code until the user picks it. Give several options when the look is open.
- Build on the current UI, including changes the user made themselves. Don't override them.
- Apply a change to every variant of a screen, such as custom lobbies and non-leaders, unless told otherwise.
- Text on the phone says "desktop app", not "agent".
- Animations that respond to input run at 120 Hz (`glide` in `apps/mobile/src/theme/glide.ts`). Looping ones stay at 60 FPS to save power.

## The real League client

- Reading from it is fine. Never send invites, queue, kick or change anything in it unless asked.
- Remove temporary sample data before finishing.

## Desktop and phone compatibility

- When a change needs both apps updated, say so in the changelog.
- `tauri dev` compiles the agent only when it starts, so ask for a restart before testing agent or protocol changes.

## Before pushing

Update these in the same push as the changes they describe:

- **`CHANGELOG.md`**: add what changed for users under `## Unreleased`, above the latest version. Create the section if it's missing. Write it as release notes: it is published as is, and it should be enough to release from without going back through the code or git history.
- **READMEs**: bring the root `README.md` and the README of each app or package you changed up to date.

When releasing, rename `## Unreleased` to `## <version>` or `## <version> - <title>`.
