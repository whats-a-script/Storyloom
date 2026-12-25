#!/bin/bash
# Makes the one-file Mac installer from a commit:  bash tools/build-mac-installer.sh [OUT_DIR] [COMMIT]
# Makes OUT_DIR/Storyloom-<version>-Mac-Installer.zip, with "Install Storyloom.command" inside. The zip
# keeps the file marked as runnable, which a bare download would lose.
# Needs git, tar, gzip, base64, shasum and zip. Works on a Mac or Linux.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$here/dist}"; commit="${2:-HEAD}"
mkdir -p "$out"; out="$(cd "$out" && pwd)"
cd "$here"
version="$(git show "$commit:package.json" | sed -n 's/^ *"version": *"\([0-9.]*\)".*/\1/p')"
git show "$commit:package.json" | grep '"name": *"storyloom-mac"' > /dev/null || { echo "$commit is not the Mac version. Build from the mac branch." >&2; exit 1; }
tmp="$(mktemp -d)"; trap 'rm -rf "${tmp:?}"' EXIT

git archive --format=tar "$commit" | gzip -9n > "$tmp/files.tgz"
# Never ship anyone's settings or stories.
if tar -tzf "$tmp/files.tgz" | grep -E '^(config\.json|vault/|node_modules/|\.storyloom-)'; then echo "Private files are in the commit." >&2; exit 1; fi

sha="$(shasum -a 256 "$tmp/files.tgz" | cut -d ' ' -f 1)"
file="$tmp/Install Storyloom.command"
git show "$commit:tools/mac-installer.sh" | sed -e "s/__VERSION__/$version/g" -e "s/__SHA256__/$sha/" > "$file"
{ base64 < "$tmp/files.tgz" | tr -d '\n' | fold -w 76; echo; } >> "$file"
chmod 755 "$file"
name="Storyloom-$version-Mac-Installer.zip"
(cd "$tmp" && zip -qX "$name" "Install Storyloom.command")
mv -f "$tmp/$name" "$out/$name"
echo "$out/$name"
