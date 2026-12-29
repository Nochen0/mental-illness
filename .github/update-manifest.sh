#!/usr/bin/env bash
# Usage: update-manifest.sh <version> <installer> <repo>. Prints the latest.json that installed desktop apps check.
set -euo pipefail
name="$(basename "$2")"

# GitHub replaces spaces in asset names with dots
jq -n --arg version "$1" --arg signature "$(cat "$2.sig")" \
  --arg url "https://github.com/$3/releases/download/$1/${name// /.}" \
  '{version: $version, platforms: {"windows-x86_64": {signature: $signature, url: $url}}}'
