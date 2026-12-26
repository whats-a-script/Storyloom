#!/bin/bash
# Prepares the public download page as a private draft on GitHub Releases:
#   release.sh <folder with the .pkg and .exe> [--check]
# --check only makes the files and the text, and prints them. Nobody else can see a draft. It becomes
# public when someone opens it on GitHub and presses Publish release. A published one is never changed.
# The files have the same names in every version, so these links always give the newest:
#   https://github.com/whats-a-script/Storyloom/releases/latest/download/Storyloom-Mac.pkg
#   https://github.com/whats-a-script/Storyloom/releases/latest/download/Storyloom-Windows.exe
set -euo pipefail
cd "$(dirname "$0")/.."
in="$1"; check="${2:-}"
version_in() { sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p'; }
mac="$(version_in < package.json)"; pc="$(git show origin/main:package.json | version_in)"
if [ "$mac" != "$pc" ]; then
  echo "::notice::No download page yet: the Mac version is $mac and the PC version is $pc. Merge the matching version into main, then run this again."
  [ "$check" = --check ] || exit 0
fi
[ -f "$in/Storyloom-$mac-Mac.pkg" ] && [ -f "$in/Storyloom-$pc-Windows.exe" ] || { echo "The installers for $mac and $pc aren't in $in." >&2; exit 1; }
out="$(mktemp -d)"; trap 'rm -rf "${out:?}"' EXIT
cp "$in/Storyloom-$mac-Mac.pkg" "$out/Storyloom-Mac.pkg"
cp "$in/Storyloom-$pc-Windows.exe" "$out/Storyloom-Windows.exe"
short="${mac%.0}"; short="${short%.0}"; tag="v$short"

{
  cat <<'TEXT'
An AI story adventure game that runs on your own computer, free to play.

## Download

- **Mac:** `Storyloom-Mac.pkg`, for macOS 14 or newer. An Apple chip is much faster than Intel.
- **Windows:** `Storyloom-Windows.exe`, for 64-bit Windows 10 or 11. A graphics card makes it much faster.

They're under **Assets** below. You don't need the source code files.

## Installing

Your computer warns you the first time, because Storyloom isn't signed with a paid developer certificate.

- **Mac:** double-click the file and press **Done** on the warning. Open **System Settings**, **Privacy & Security**, scroll down, and press **Open Anyway**.
- **Windows:** press **More info**, then **Run anyway**.

After installing, setup helps you add the storyteller: Ollama, a free app, and a model that fits your computer (2 to 5 GB for most). Already have Storyloom? The installer updates it and keeps your settings, worlds and saves.

TEXT
  echo "## What's new"
  echo
  awk -v h="## $tag" '$0 == h { on = 1; next } /^## / { on = 0 } on' CHANGELOG.md
  echo "## File checksums (SHA-256)"
  echo
  (cd "$out" && for f in Storyloom-*; do echo "- \`$f\`: \`$(sha256sum < "$f" | cut -d ' ' -f 1)\`"; done)
} > "$out/notes.md"

if [ "$check" = --check ]; then cat "$out/notes.md"; ls -l "$out"; exit 0; fi
state="$(gh release view "$tag" --json isDraft --jq .isDraft 2>/dev/null || echo none)"
case "$state" in
  false) echo "::notice::$tag is already public, so it was left as it is."; exit 0 ;;
  none) gh release create "$tag" --draft --target "$GITHUB_SHA" --title "Storyloom $short" --notes-file "$out/notes.md" "$out/Storyloom-Mac.pkg" "$out/Storyloom-Windows.exe" ;;
  true) gh release edit "$tag" --draft --target "$GITHUB_SHA" --notes-file "$out/notes.md"
        gh release upload "$tag" --clobber "$out/Storyloom-Mac.pkg" "$out/Storyloom-Windows.exe" ;;
esac
echo "::notice::The draft download page for $tag is ready under Releases."
