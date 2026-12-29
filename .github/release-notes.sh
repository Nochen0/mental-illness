#!/usr/bin/env bash
# Usage: release-notes.sh <version> title|body. Fails if CHANGELOG.md has no notes for the version.
set -euo pipefail
version="$1"

body="$(awk -v v="$version" '/^## / { found = ($2 == v); next } found' CHANGELOG.md)"
if [ -z "${body//[[:space:]]/}" ]; then
  echo "::error::CHANGELOG.md has no notes for $version" >&2
  exit 1
fi

case "$2" in
  title)
    suffix="$(awk -v v="$version" '/^## / && $2 == v { sub(/^## +[^ ]+( +- +)?/, ""); print; exit }' CHANGELOG.md)"
    echo "Mental Illness $version${suffix:+ - $suffix}"
    ;;
  body)
    printf '%s\n\nInstall the same version on your PC and phone.\n' "$(sed '/./,$!d' <<<"$body")"
    ;;
esac
