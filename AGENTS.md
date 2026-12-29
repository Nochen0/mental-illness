# Repository rules

## Before pushing

Update these in the same push as the changes they describe:

- **`CHANGELOG.md`**: add what changed for users under `## Unreleased`, above the latest version. Create the section if it's missing. Write it as release notes: it is published as is, and it should be enough to release from without going back through the code or git history.
- **READMEs**: bring the root `README.md` and the README of each app or package you changed up to date.

When releasing, rename `## Unreleased` to `## <version>` or `## <version> - <title>`.
